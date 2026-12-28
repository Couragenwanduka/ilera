package com.hospitalManagement.demo.billing;

import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import tools.jackson.databind.JsonNode;

/**
 * Calls https://api.paystack.co with the secret key. The key is never logged or sent
 * anywhere else.
 */
@Component
public class PaystackHttpClient implements PaystackClient {

	private final String secretKey;

	private final RestClient http;

	public PaystackHttpClient(@Value("${paystack.secret-key:}") String secretKey,
			@Value("${paystack.base-url:https://api.paystack.co}") String baseUrl) {
		this.secretKey = secretKey == null ? "" : secretKey.trim();
		this.http = RestClient.builder()
			.baseUrl(baseUrl)
			.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + this.secretKey)
			.build();
	}

	@Override
	public boolean enabled() {
		return !secretKey.isEmpty();
	}

	@Override
	public String initialize(String email, long amountKobo, String reference, String callbackUrl) {
		JsonNode body = call(() -> http.post()
			.uri("/transaction/initialize")
			.contentType(MediaType.APPLICATION_JSON)
			.body(Map.of("email", email, "amount", amountKobo, "currency", "NGN", "reference", reference,
					"callback_url", callbackUrl))
			.retrieve()
			.body(JsonNode.class));
		return body.path("data").path("authorization_url").asString();
	}

	@Override
	public Verification verify(String reference) {
		JsonNode data = call(
				() -> http.get().uri("/transaction/verify/{reference}", reference).retrieve().body(JsonNode.class))
			.path("data");
		String status = data.path("status").asString();
		return new Verification("success".equals(status), Set.of("success", "failed", "reversed").contains(status),
				data.path("amount").asLong(), data.path("currency").asString(), data.path("channel").asString());
	}

	private JsonNode call(java.util.function.Supplier<JsonNode> request) {
		try {
			JsonNode body = request.get();
			if (body == null || !body.path("status").asBoolean(false)) {
				throw new PaystackException("Paystack did not accept the request.");
			}
			return body;
		}
		catch (RestClientException e) {
			throw new PaystackException("We could not reach Paystack.");
		}
	}

	/**
	 * A Paystack problem, worded for the person paying. Holds no keys or card details.
	 */
	public static class PaystackException extends RuntimeException {

		public PaystackException(String message) {
			super(message);
		}

	}

}
