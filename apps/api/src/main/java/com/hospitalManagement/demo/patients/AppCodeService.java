package com.hospitalManagement.demo.patients;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

/**
 * App codes for walk-ins. The desk gives one to a patient standing in front of them (who
 * has shown who they are); the patient signs up with it and their hospital number, and
 * the account joins the record that already holds their visits and results.
 */
@Service
public class AppCodeService {

	/** Long enough to sign up at home after the visit. */
	static final int DAYS = 7;

	static final int MAX_WRONG = 5;

	/** No 0/O, 1/I/L, so it can be read out and typed from paper. */
	private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

	private static final SecureRandom RANDOM = new SecureRandom();

	public record Status(boolean hasAccount, OffsetDateTime codeExpiresAt) {
	}

	public record Issued(String code, OffsetDateTime expiresAt) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public AppCodeService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public Status status(UUID patientId) {
		Boolean hasAccount = jdbc
			.query("SELECT email_hash IS NOT NULL FROM patients WHERE id = ?", (rs, i) -> rs.getBoolean(1), patientId)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		OffsetDateTime until = jdbc.query("""
				SELECT expires_at FROM patient_app_code
				WHERE patient_id = ? AND used_at IS NULL AND expires_at > ? AND wrong_tries < ?
				""", (rs, i) -> rs.getObject(1, OffsetDateTime.class), patientId, now(), MAX_WRONG)
			.stream()
			.findFirst()
			.orElse(null);
		return new Status(hasAccount, hasAccount ? null : until);
	}

	/** A new code replaces any earlier one. Shown once; only its hash is kept. */
	@Transactional
	public Issued issue(UUID patientId, UUID by) {
		Status s = status(patientId);
		if (s.hasAccount()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient already has an app account.");
		}
		Boolean died = jdbc.queryForObject("SELECT died_at IS NOT NULL FROM patients WHERE id = ?", Boolean.class,
				patientId);
		if (Boolean.TRUE.equals(died)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This record is closed.");
		}
		StringBuilder code = new StringBuilder();
		for (int i = 0; i < 8; i++) {
			code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
		}
		String shown = code.substring(0, 4) + "-" + code.substring(4);
		OffsetDateTime now = now();
		OffsetDateTime until = now.plusDays(DAYS);
		jdbc.update(
				"""
						INSERT INTO patient_app_code (patient_id, code_hash, issued_by, issued_at, expires_at) VALUES (?, ?, ?, ?, ?)
						ON CONFLICT (patient_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, issued_by = EXCLUDED.issued_by,
						    issued_at = EXCLUDED.issued_at, expires_at = EXCLUDED.expires_at, wrong_tries = 0, used_at = NULL
						""",
				patientId, hash(code.toString()), by, now, until);
		return new Issued(shown, until);
	}

	/**
	 * The walk-in record this hospital number and code open, ready to be claimed. Every
	 * failure gets the same message, so it does not tell anyone which part was wrong.
	 */
	@Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW,
			noRollbackFor = ResponseStatusException.class)
	public UUID check(String hospitalNumber, String code) {
		ResponseStatusException no = new ResponseStatusException(HttpStatus.BAD_REQUEST,
				"That hospital number and app code do not match. Check both, or ask the desk for a new code.");
		UUID id = jdbc.query("""
				SELECT p.id FROM patients p JOIN patient_app_code c ON c.patient_id = p.id
				WHERE upper(p.hospital_number) = upper(?) AND p.email_hash IS NULL AND p.died_at IS NULL
				  AND c.used_at IS NULL AND c.expires_at > ? AND c.wrong_tries < ?
				FOR UPDATE OF c
				""", (rs, i) -> rs.getObject(1, UUID.class), hospitalNumber.trim(), now(), MAX_WRONG)
			.stream()
			.findFirst()
			.orElseThrow(() -> no);
		String typed = code.toUpperCase().replaceAll("[^0-9A-Z]", "");
		if (jdbc.update("UPDATE patient_app_code SET used_at = ? WHERE patient_id = ? AND code_hash = ?", now(), id,
				hash(typed)) == 0) {
			// Kept: this method's own transaction commits even when it throws.
			jdbc.update("UPDATE patient_app_code SET wrong_tries = wrong_tries + 1 WHERE patient_id = ?", id);
			throw no;
		}
		return id;
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock.withZone(ClockConfig.LAGOS));
	}

	private static String hash(String s) {
		try {
			return HexFormat.of()
				.formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
		}
		catch (java.security.NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

}
