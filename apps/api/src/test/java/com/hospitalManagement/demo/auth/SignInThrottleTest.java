package com.hospitalManagement.demo.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class SignInThrottleTest {

	private Instant now = Instant.parse("2026-12-27T09:00:00Z");

	private final Clock clock = new Clock() {
		@Override
		public ZoneOffset getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	};

	private final SignInThrottle throttle = new SignInThrottle(clock, 3);

	@Test
	void slowsDownAnAddressAfterTheFreeTriesButNeverLocksIt() {
		for (int i = 0; i < 3; i++) {
			throttle.check("10.0.0.1");
			throttle.wrong("10.0.0.1");
		}
		assertThatCode(() -> throttle.check("10.0.0.1")).doesNotThrowAnyException();

		throttle.wrong("10.0.0.1");
		assertThatThrownBy(() -> throttle.check("10.0.0.1")).isInstanceOf(ResponseStatusException.class)
			.hasMessageContaining("Wait");
		// Another computer is not held up.
		assertThatCode(() -> throttle.check("10.0.0.2")).doesNotThrowAnyException();

		// The wait doubles, but never goes past 30 seconds.
		for (int i = 0; i < 10; i++) {
			throttle.wrong("10.0.0.1");
		}
		now = now.plus(Duration.ofSeconds(29));
		assertThatThrownBy(() -> throttle.check("10.0.0.1")).isInstanceOf(ResponseStatusException.class);
		now = now.plus(Duration.ofSeconds(2));
		assertThatCode(() -> throttle.check("10.0.0.1")).doesNotThrowAnyException();

		// Quiet for the whole window: the count starts again.
		now = now.plus(Duration.ofMinutes(16));
		throttle.wrong("10.0.0.1");
		assertThatCode(() -> throttle.check("10.0.0.1")).doesNotThrowAnyException();
	}

}
