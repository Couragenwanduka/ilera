package com.hospitalManagement.demo.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Slows down wrong sign-ins from one address, across every staff ID and email, so nobody can
 * guess PINs by trying many IDs. It never locks an address out: ward computers can share one
 * address, and staff must still get in during an emergency. After {@link #FREE} wrong tries in
 * {@link #WINDOW}, each further wrong try means a wait that doubles up to {@link #MAX_WAIT}.
 * A right sign-in does not clear the count. Kept in the database, so every API instance
 * shares it and a restart does not reset it.
 */
@Component
public class SignInThrottle {

	static final Duration WINDOW = Duration.ofMinutes(15);

	static final Duration MAX_WAIT = Duration.ofSeconds(30);

	private final JdbcTemplate jdbc;

	private final Clock clock;

	private final int free;

	public SignInThrottle(JdbcTemplate jdbc, Clock clock, @Value("${auth.throttle.free:10}") int free) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.free = free;
	}

	/** Throws 429 if this address must wait before trying again. */
	public void check(String address) {
		List<OffsetDateTime> next = jdbc.queryForList("SELECT next_allowed FROM sign_in_try WHERE address = ?",
				OffsetDateTime.class, key(address));
		Instant now = clock.instant();
		if (!next.isEmpty() && now.isBefore(next.get(0).toInstant())) {
			long seconds = Math.max(1, Duration.between(now, next.get(0).toInstant()).toSeconds() + 1);
			throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
					"Too many wrong tries from this computer. Wait " + seconds + " seconds, then try again.");
		}
	}

	public void wrong(String address) {
		OffsetDateTime now = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
		// One statement, so two wrong tries at the same moment both count.
		int wrong = jdbc.queryForObject("""
				INSERT INTO sign_in_try (address, wrong, last_at, next_allowed) VALUES (?, 1, ?, ?)
				ON CONFLICT (address) DO UPDATE SET
				    wrong = CASE WHEN sign_in_try.last_at < ? THEN 1 ELSE sign_in_try.wrong + 1 END,
				    last_at = EXCLUDED.last_at
				RETURNING wrong
				""", Integer.class, key(address), now, now, now.minus(WINDOW));
		jdbc.update("UPDATE sign_in_try SET next_allowed = ? WHERE address = ?", now.plus(wait(wrong)), key(address));
	}

	private Duration wait(int wrong) {
		if (wrong <= free) {
			return Duration.ZERO;
		}
		Duration wait = Duration.ofSeconds(1L << Math.min(wrong - free, 5));
		return wait.compareTo(MAX_WAIT) > 0 ? MAX_WAIT : wait;
	}

	private static String key(String address) {
		return address.length() > 64 ? address.substring(0, 64) : address;
	}

	@Scheduled(fixedDelayString = "PT15M")
	void forgetQuietAddresses() {
		jdbc.update("DELETE FROM sign_in_try WHERE last_at < ?",
				OffsetDateTime.ofInstant(clock.instant().minus(WINDOW), ZoneOffset.UTC));
	}

}
