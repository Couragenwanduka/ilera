package com.hospitalManagement.demo.calls;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

/**
 * TURN passwords must be what coturn's use-auth-secret checks: HMAC-SHA1 of
 * "expiry:user".
 */
class CallPassTurnTest {

	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-28T10:00:00Z"), ZoneOffset.UTC);

	@Test
	void noTurnDetailsWhenNoneAreSet() {
		CallPass pass = new CallPass("test-calls-secret-0123456789", "/calls", JsonMapper.builder().build(), CLOCK, "",
				"");
		assertThat(pass.issue(UUID.randomUUID(), UUID.randomUUID(), "A", true).iceServers()).isEmpty();
	}

	@Test
	void turnPasswordsUseCoturnsSharedSecretForm() throws Exception {
		String secret = "turn-secret-0123456789abcdef";
		CallPass pass = new CallPass("test-calls-secret-0123456789", "/calls", JsonMapper.builder().build(), CLOCK,
				"turn:203.0.113.5:3478?transport=udp, turn:203.0.113.5:3478?transport=tcp", secret);
		UUID user = UUID.randomUUID();
		CallPass.IceServer s = pass.issue(UUID.randomUUID(), user, "A", true).iceServers().get(0);
		assertThat(s.urls()).containsExactly("turn:203.0.113.5:3478?transport=udp",
				"turn:203.0.113.5:3478?transport=tcp");
		long expiry = CLOCK.instant().getEpochSecond() + CallPass.TURN_SECONDS;
		assertThat(s.username()).isEqualTo(expiry + ":" + user);
		Mac mac = Mac.getInstance("HmacSHA1");
		mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
		assertThat(s.credential())
			.isEqualTo(Base64.getEncoder().encodeToString(mac.doFinal(s.username().getBytes(StandardCharsets.UTF_8))));
	}

}
