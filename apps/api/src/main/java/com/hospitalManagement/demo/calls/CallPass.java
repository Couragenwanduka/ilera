package com.hospitalManagement.demo.calls;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.ObjectMapper;

/**
 * A short-lived pass into one call, signed with the secret the calls service shares.
 * The calls service trusts the pass and nothing else, so only the API decides who joins.
 */
@Component
public class CallPass {

	/** Long enough to open the camera and connect; joining later needs a new pass. */
	static final long SECONDS = 120;

	private final String secret;

	private final String url;

	private final ObjectMapper json;

	private final Clock clock;

	public CallPass(@Value("${calls.secret:}") String secret, @Value("${calls.url:/calls}") String url, ObjectMapper json, Clock clock) {
		this.secret = secret;
		this.url = url;
		this.json = json;
		this.clock = clock;
	}

	public record Issued(String token, String url, Instant expiresAt) {
	}

	public Issued issue(UUID call, UUID user, String name, boolean video) {
		if (secret.length() < 16) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Calls are not set up on this server yet.");
		}
		Instant exp = Instant.now(clock).plusSeconds(SECONDS);
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("call", call.toString());
		body.put("sub", user.toString());
		body.put("name", name);
		body.put("video", video);
		body.put("exp", exp.getEpochSecond());
		return new Issued(sign(json.writeValueAsString(body)), url, exp);
	}

	String sign(String payload) {
		Base64.Encoder b64 = Base64.getUrlEncoder().withoutPadding();
		String part = b64.encodeToString(payload.getBytes(StandardCharsets.UTF_8));
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
			return part + "." + b64.encodeToString(mac.doFinal(part.getBytes(StandardCharsets.US_ASCII)));
		}
		catch (java.security.GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

}
