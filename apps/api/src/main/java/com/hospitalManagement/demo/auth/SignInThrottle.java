package com.hospitalManagement.demo.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Slows down wrong sign-ins from one address, across every staff ID and email, so nobody can
 * guess PINs by trying many IDs. It never locks an address out: ward computers can share one
 * address, and staff must still get in during an emergency. After {@link #FREE} wrong tries in
 * {@link #WINDOW}, each further wrong try means a wait that doubles up to {@link #MAX_WAIT}.
 * A right sign-in does not clear the count. Kept in memory: one API instance.
 */
@Component
public class SignInThrottle {

	static final Duration WINDOW = Duration.ofMinutes(15);

	static final Duration MAX_WAIT = Duration.ofSeconds(30);

	private record Tries(int wrong, Instant last, Instant nextAllowed) {
	}

	private final Map<String, Tries> byAddress = new ConcurrentHashMap<>();

	private final Clock clock;

	private final int free;

	public SignInThrottle(Clock clock, @Value("${auth.throttle.free:10}") int free) {
		this.clock = clock;
		this.free = free;
	}

	/** Throws 429 if this address must wait before trying again. */
	public void check(String address) {
		Tries t = byAddress.get(address);
		Instant now = clock.instant();
		if (t != null && now.isBefore(t.nextAllowed())) {
			long seconds = Math.max(1, Duration.between(now, t.nextAllowed()).toSeconds() + 1);
			throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
					"Too many wrong tries from this computer. Wait " + seconds + " seconds, then try again.");
		}
	}

	public void wrong(String address) {
		Instant now = clock.instant();
		byAddress.compute(address, (a, t) -> {
			int wrong = (t == null || t.last().plus(WINDOW).isBefore(now)) ? 1 : t.wrong() + 1;
			Duration wait = Duration.ZERO;
			if (wrong > free) {
				int over = Math.min(wrong - free, 5);
				wait = Duration.ofSeconds(1L << over);
				if (wait.compareTo(MAX_WAIT) > 0) {
					wait = MAX_WAIT;
				}
			}
			return new Tries(wrong, now, now.plus(wait));
		});
	}

	@Scheduled(fixedDelayString = "PT15M")
	void forgetQuietAddresses() {
		Instant cutoff = clock.instant().minus(WINDOW);
		byAddress.values().removeIf(t -> t.last().isBefore(cutoff));
	}

}
