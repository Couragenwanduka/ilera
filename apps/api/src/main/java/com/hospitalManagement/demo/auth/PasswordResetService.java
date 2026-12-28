package com.hospitalManagement.demo.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.utils.EmailSender;

/**
 * "Forgot password" for patients. Asking always gets the same answer, so it never tells
 * anyone whether an email has an account. The link works once, for 30 minutes. Staff do
 * not use this: the admin gives them a new setup code.
 */
@Service
public class PasswordResetService {

	static final int MINUTES = 30;

	/** At most this many links for one account in an hour. */
	static final int PER_HOUR = 3;

	private static final SecureRandom RANDOM = new SecureRandom();

	private final JdbcTemplate jdbc;

	private final PatientRepository patients;

	private final PatientService patientService;

	private final EmailSender email;

	private final Clock clock;

	private final String appUrl;

	public PasswordResetService(JdbcTemplate jdbc, PatientRepository patients, PatientService patientService,
			EmailSender email, Clock clock, @Value("${app.patient-url:http://localhost:5180}") String appUrl) {
		this.jdbc = jdbc;
		this.patients = patients;
		this.patientService = patientService;
		this.email = email;
		this.clock = clock;
		this.appUrl = appUrl.replaceAll("/+$", "");
	}

	/** Sends a link if the email belongs to a living patient. Quiet either way. */
	@Transactional
	public void ask(String address) {
		String hash = patientService.hashEmail(address.trim().toLowerCase());
		var found = patients.findByEmailHash(hash).filter((p) -> p.getDiedAt() == null);
		if (found.isEmpty()) {
			return;
		}
		var p = found.get();
		OffsetDateTime now = now();
		Integer recent = jdbc.queryForObject(
				"SELECT count(*) FROM password_reset WHERE patient_id = ? AND created_at > ?", Integer.class, p.getId(),
				now.minusHours(1));
		if (recent != null && recent >= PER_HOUR) {
			return;
		}
		byte[] raw = new byte[32];
		RANDOM.nextBytes(raw);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
		jdbc.update("INSERT INTO password_reset (token_hash, patient_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
				sha256(token), p.getId(), now, now.plusMinutes(MINUTES));
		String to = p.getEmail();
		String iv = p.getIv();
		String body = "Hello " + p.getFirstName() + ",\n\n"
				+ "Someone asked to reset the password for your Ìlera account. "
				+ "To choose a new one, open this link within " + MINUTES + " minutes:\n\n" + appUrl
				+ "/reset-password#" + token
				+ "\n\nIf it was not you, you can ignore this email. Your password has not changed.\n\nÌlera";
		// Sent after the commit and off the request, so the answer takes as long whether
		// or not
		// the email has an account. The token is after "#" so it never reaches a server
		// log.
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				CompletableFuture.runAsync(() -> email.sendToStored(to, iv, "Reset your Ìlera password", body));
			}
		});
	}

	/** Sets the new password and uses up every open link for the account. */
	@Transactional
	public UUID reset(String token, String password) {
		int bytes = password.getBytes(StandardCharsets.UTF_8).length;
		if (password.length() < 10 || bytes > 72) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Choose a password of at least 10 characters (72 at most).");
		}
		OffsetDateTime now = now();
		UUID patientId = jdbc
			.query("""
					SELECT patient_id FROM password_reset WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? FOR UPDATE
					""",
					(rs, i) -> rs.getObject(1, UUID.class), sha256(token), now)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.GONE,
					"This link has expired or was already used. Ask for a new one."));
		jdbc.update("UPDATE patients SET password = ? WHERE id = ?", new BCryptPasswordEncoder().encode(password),
				patientId);
		jdbc.update("UPDATE password_reset SET used_at = ? WHERE patient_id = ? AND used_at IS NULL", now, patientId);
		return patientId;
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock.withZone(ClockConfig.LAGOS));
	}

	static String sha256(String s) {
		try {
			return HexFormat.of()
				.formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
		}
		catch (java.security.NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

}
