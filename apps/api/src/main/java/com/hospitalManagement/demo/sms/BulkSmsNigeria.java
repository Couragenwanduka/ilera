package com.hospitalManagement.demo.sms;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * BulkSMS Nigeria (API v2). Off unless SMS_ENABLED=true and a token is set. The sandbox
 * (BULKSMSNIGERIA_SANDBOX, on by default) accepts messages without delivering them.
 */
@Component
public class BulkSmsNigeria implements SmsGateway {

	static final String LIVE = "https://www.bulksmsnigeria.com/api/v2";

	static final String SANDBOX = "https://www.bulksmsnigeria.com/api/sandbox/v2";

	private final boolean on;

	private final String token;

	private final String sender;

	private final String base;

	private final HttpClient http = HttpClient.newBuilder()
		.connectTimeout(Duration.ofSeconds(10))
		.followRedirects(HttpClient.Redirect.NEVER)
		.build();

	private final ObjectMapper json = new ObjectMapper();

	public BulkSmsNigeria(@Value("${sms.enabled:false}") boolean on, @Value("${sms.token:}") String token,
			@Value("${sms.sender:Ilera}") String sender, @Value("${sms.sandbox:true}") boolean sandbox,
			@Value("${sms.base-url:}") String baseUrl) {
		this.on = on;
		this.token = token == null ? "" : token.trim();
		this.sender = sender;
		this.base = baseUrl != null && !baseUrl.isBlank() ? baseUrl : sandbox ? SANDBOX : LIVE;
	}

	@Override
	public boolean enabled() {
		return on && !token.isEmpty();
	}

	@Override
	public String send(String to, String body, String reference) {
		if (!enabled()) {
			throw new SmsFailure("SMS is not set up.");
		}
		Map<String, Object> msg = new LinkedHashMap<>();
		msg.put("from", sender);
		msg.put("to", to.replaceFirst("^\\+", ""));
		msg.put("body", body);
		msg.put("gateway", to.startsWith("+234") ? "direct-refund" : "international");
		msg.put("customer_reference", reference);
		HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/sms"))
			.timeout(Duration.ofSeconds(15))
			.header("Authorization", "Bearer " + token)
			.header("Accept", "application/json")
			.header("Content-Type", "application/json")
			.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(msg)))
			.build();
		HttpResponse<String> res;
		try {
			res = http.send(req, HttpResponse.BodyHandlers.ofString());
		}
		catch (IOException e) {
			// It may have gone out: never retry on our own.
			throw new SmsFailure("No answer from the SMS provider; it may or may not have been sent.");
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new SmsFailure("Sending was interrupted.");
		}
		int code = res.statusCode();
		if (code == 401 || code == 403) {
			throw new SmsFailure("The SMS provider refused the token or the sender name.");
		}
		if (code == 402) {
			throw new SmsFailure("The SMS account has no credit left.");
		}
		if (code >= 500) {
			throw new SmsFailure("The SMS provider had a problem; it may or may not have been sent.");
		}
		JsonNode data;
		try {
			data = json.readTree(res.body());
		}
		catch (RuntimeException e) {
			throw new SmsFailure("The SMS provider sent an answer we could not read.");
		}
		JsonNode id = data.path("data").path("message_id");
		if (code >= 400 || !"success".equals(data.path("status").asString("")) || !id.isString()) {
			throw new SmsFailure("The SMS provider did not take the message.");
		}
		return id.asString();
	}

}
