package com.hospitalManagement.demo.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CustomUserDetailsService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

/**
 * Staff number + PIN sign-in. Five wrong PINs lock the number for 15 minutes. An unknown
 * number gets the same answer as a wrong PIN, and the same bcrypt work, so neither the
 * message nor the timing says which numbers exist.
 */
@Service
public class StaffPinService {

	static final int MAX_ATTEMPTS = 5;

	static final Duration LOCK = Duration.ofMinutes(15);

	private final StaffPinRepository repository;

	private final PasswordEncoder passwordEncoder;

	private final CustomUserDetailsService users;

	private final Clock clock;

	/**
	 * A real bcrypt hash of nothing in particular, checked when the number is unknown.
	 */
	private final String decoyHash;

	public StaffPinService(StaffPinRepository repository, PasswordEncoder passwordEncoder,
			CustomUserDetailsService users, Clock clock) {
		this.repository = repository;
		this.passwordEncoder = passwordEncoder;
		this.users = users;
		this.clock = clock;
		this.decoyHash = passwordEncoder.encode("decoy-" + UUID.randomUUID());
	}

	public static String normalise(String staffNumber) {
		return staffNumber == null ? "" : staffNumber.trim().toUpperCase(Locale.ROOT);
	}

	/** Sets or resets a PIN. Unlocks the number. */
	@Transactional
	public void setPin(String staffNumber, Role role, UUID accountId, String pin) {
		if (pin == null || !pin.matches("\\d{6}")) {
			throw new IllegalArgumentException("A PIN is 6 digits");
		}
		StaffPin p = repository.findById(normalise(staffNumber)).orElseGet(StaffPin::new);
		p.setStaffNumber(normalise(staffNumber));
		p.setAccountRole(role);
		p.setAccountId(accountId);
		p.setPinHash(passwordEncoder.encode(pin));
		p.setFailedAttempts(0);
		p.setLockedUntil(null);
		p.setChangedAt(OffsetDateTime.now(clock));
		repository.save(p);
	}

	/**
	 * Checks the PIN and returns who signed in. Wrong PINs are counted even though this
	 * throws.
	 */
	@Transactional(noRollbackFor = ResponseStatusException.class)
	public SignedInUser signIn(String staffNumber, String pin) {
		var found = repository.findById(normalise(staffNumber));
		if (found.isEmpty()) {
			passwordEncoder.matches(pin == null ? "" : pin, decoyHash);
			throw wrong();
		}
		StaffPin p = found.get();
		OffsetDateTime now = OffsetDateTime.now(clock);
		if (p.getLockedUntil() != null && p.getLockedUntil().isAfter(now)) {
			throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
					"Too many wrong PINs. Try again in 15 minutes, or ask a ward lead to reset it.");
		}
		if (pin == null || !passwordEncoder.matches(pin, p.getPinHash())) {
			int attempts = p.getFailedAttempts() + 1;
			if (attempts >= MAX_ATTEMPTS) {
				p.setFailedAttempts(0);
				p.setLockedUntil(now.plus(LOCK));
			}
			else {
				p.setFailedAttempts(attempts);
			}
			repository.save(p);
			throw wrong();
		}
		p.setFailedAttempts(0);
		p.setLockedUntil(null);
		repository.save(p);
		try {
			return users.loadById(p.getAccountRole(), p.getAccountId());
		}
		catch (org.springframework.security.core.userdetails.UsernameNotFoundException e) {
			// Only reached with the right PIN, so saying why does not help a guesser.
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "This account is turned off. Ask the admin.");
		}
	}

	private static ResponseStatusException wrong() {
		return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "That staff ID and PIN do not match.");
	}

}
