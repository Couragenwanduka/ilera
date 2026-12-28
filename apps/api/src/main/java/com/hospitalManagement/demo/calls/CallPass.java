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
 * A short-lived pass into one call, signed with the secret the calls service shares. The
 * calls service trusts the pass and nothing else, so only the API decides who joins.
 */
@Component
public class CallPass {

	/** Long enough to open the camera and connect; joining later needs a new pass. */
	static final long SECONDS = 120;

	private final String secret;

	private final String url;

	private final ObjectMapper json;

	private final Clock clock;

	/**
	 * TURN relays for phones behind strict networks, e.g.
	 * "turn:turn.example.ng:3478?transport=udp".
	 */
	private final java.util.List<String> turnUrls;

	/**
	 * Shared with coturn (use-auth-secret): it checks the time-limited passwords made
	 * here.
	 */
	private final String turnSecret;

	/** How long a TURN password works: longer than any call. */
	static final long TURN_SECONDS = 6 * 3600;

	public CallPass(@Value("${calls.secret:}") String secret, @Value("${calls.url:/calls}") String url,
			ObjectMapper json, Clock clock, @Value("${calls.turn-urls:}") String turnUrls,
			@Value("${calls.turn-secret:}") String turnSecret) {
		this.turnUrls = java.util.Arrays.stream(turnUrls.split(","))
			.map(String::trim)
			.filter(u -> !u.isEmpty())
			.toList();
		this.turnSecret = turnSecret;
		this.secret = secret;
		this.url = url;
		this.json = json;
		this.clock = clock;
	}

	public record Issued(String token, String url, Instant expiresAt, java.util.List<IceServer> iceServers) {
	}

	/** One TURN server, as the browser's RTCIceServer wants it. */
	public record IceServer(java.util.List<String> urls, String username, String credential) {
	}

	public Issued issue(UUID call, UUID user, String name, boolean video) {
		if (secret.length() < 16) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
					"Calls are not set up on this server yet.");
		}
		Instant exp = Instant.now(clock).plusSeconds(SECONDS);
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("call", call.toString());
		body.put("sub", user.toString());
		body.put("name", name);
		body.put("video", video);
		body.put("exp", exp.getEpochSecond());
		return new Issued(sign(json.writeValueAsString(body)), url, exp, turn(user));
	}

	/**
	 * TURN details in coturn's shared-secret form: the user name is "expiry:user" and the
	 * password is the HMAC-SHA1 of it. Nothing when no TURN server is set.
	 */
	java.util.List<IceServer> turn(UUID user) {
		if (turnUrls.isEmpty() || turnSecret.length() < 16) {
			return java.util.List.of();
		}
		String name = (Instant.now(clock).getEpochSecond() + TURN_SECONDS) + ":" + user;
		try {
			Mac mac = Mac.getInstance("HmacSHA1");
			mac.init(new SecretKeySpec(turnSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
			String password = Base64.getEncoder().encodeToString(mac.doFinal(name.getBytes(StandardCharsets.UTF_8)));
			return java.util.List.of(new IceServer(turnUrls, name, password));
		}
		catch (java.security.GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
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
