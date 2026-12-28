package com.hospitalManagement.demo.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@ActiveProfiles("test")
class SignInThrottleTest {

	@Autowired
	private JdbcTemplate jdbc;

	private SignInThrottle throttle;

	// Addresses of this run only, so runs never share counts.
	private final String a = "test-" + UUID.randomUUID().toString().substring(0, 8) + "-a";

	private final String b = a.replace("-a", "-b");

	@BeforeEach
	void setUp() {
		throttle = new SignInThrottle(jdbc, clock, 3);
	}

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

	@Test
	void slowsDownAnAddressAfterTheFreeTriesButNeverLocksIt() {
		for (int i = 0; i < 3; i++) {
			throttle.check(a);
			throttle.wrong(a);
		}
		assertThatCode(() -> throttle.check(a)).doesNotThrowAnyException();

		throttle.wrong(a);
		assertThatThrownBy(() -> throttle.check(a)).isInstanceOf(ResponseStatusException.class)
			.hasMessageContaining("Wait");
		// Another computer is not held up.
		assertThatCode(() -> throttle.check(b)).doesNotThrowAnyException();

		// The wait doubles, but never goes past 30 seconds.
		for (int i = 0; i < 10; i++) {
			throttle.wrong(a);
		}
		now = now.plus(Duration.ofSeconds(29));
		assertThatThrownBy(() -> throttle.check(a)).isInstanceOf(ResponseStatusException.class);
		now = now.plus(Duration.ofSeconds(2));
		assertThatCode(() -> throttle.check(a)).doesNotThrowAnyException();

		// Quiet for the whole window: the count starts again.
		now = now.plus(Duration.ofMinutes(16));
		throttle.wrong(a);
		assertThatCode(() -> throttle.check(a)).doesNotThrowAnyException();

		// A second API instance sees the same count.
		SignInThrottle other = new SignInThrottle(jdbc, clock, 3);
		for (int i = 0; i < 3; i++) {
			throttle.wrong(a);
		}
		assertThatThrownBy(() -> other.check(a)).isInstanceOf(ResponseStatusException.class);
	}

}
