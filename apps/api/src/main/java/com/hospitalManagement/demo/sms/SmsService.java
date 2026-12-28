package com.hospitalManagement.demo.sms;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.hospitalManagement.demo.utils.EncryptService;

/**
 * Sends a text to a patient or doctor, by the phone number stored (encrypted) on their
 * record. The number is decrypted only here, just before sending, and is never logged or
 * kept. Each kind and reference is sent at most once, and nothing is retried on its own:
 * a provider that did not answer may still have sent it.
 */
@Service
public class SmsService {

	public enum Kind {

		VISIT_REMINDER, EMERGENCY_PAGE, CONSENT_ANSWER

	}

	/** Whose number: the table it is stored in. */
	public enum Who {

		PATIENT("patients"), DOCTOR("doctor");

		final String table;

		Who(String table) {
			this.table = table;
		}

	}

	private static final Logger log = LoggerFactory.getLogger(SmsService.class);

	private final JdbcTemplate jdbc;

	private final SmsGateway gateway;

	private final EncryptService encrypt;

	private final Clock clock;

	public SmsService(JdbcTemplate jdbc, SmsGateway gateway, EncryptService encrypt, Clock clock) {
		this.jdbc = jdbc;
		this.gateway = gateway;
		this.encrypt = encrypt;
		this.clock = clock;
	}

	public boolean enabled() {
		return gateway.enabled();
	}

	/**
	 * Sends after the current transaction commits (or now, outside one), so a rolled-back
	 * change never texts anyone. Does nothing if this one was already sent or tried.
	 */
	public void sendAfterCommit(Kind kind, UUID reference, Who who, UUID personId, String body) {
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					send(kind, reference, who, personId, body);
				}
			});
		}
		else {
			send(kind, reference, who, personId, body);
		}
	}

	/** Sends now. Returns the status recorded, or null if it was sent before. */
	public String send(Kind kind, UUID reference, Who who, UUID personId, String body) {
		// Claim the row first, so two instances never both send it.
		int claimed = jdbc.update("""
				INSERT INTO sms_message (kind, reference, status, sent_at) VALUES (?, ?, 'FAILED', ?)
				ON CONFLICT (kind, reference) DO NOTHING
				""", kind.name(), reference, OffsetDateTime.now(clock));
		if (claimed == 0) {
			return null;
		}
		String status;
		String providerId = null;
		String error = null;
		String to = gateway.enabled() ? number(who, personId) : null;
		if (!gateway.enabled()) {
			status = "OFF";
		}
		else if (to == null) {
			status = "NO_NUMBER";
		}
		else {
			try {
				providerId = gateway.send(to, body, kind.name() + "-" + reference);
				status = "SENT";
			}
			catch (SmsGateway.SmsFailure e) {
				status = "FAILED";
				error = e.getMessage();
				log.warn("SMS {} {} not sent: {}", kind, reference, e.getMessage());
			}
		}
		jdbc.update("UPDATE sms_message SET status = ?, provider_id = ?, error = ? WHERE kind = ? AND reference = ?",
				status, providerId, error == null ? null : error.substring(0, Math.min(200, error.length())),
				kind.name(), reference);
		return status;
	}

	/** What happened to one message, or null if none was tried. */
	public String status(Kind kind, UUID reference) {
		List<String> s = jdbc.queryForList("SELECT status FROM sms_message WHERE kind = ? AND reference = ?",
				String.class, kind.name(), reference);
		return s.isEmpty() ? null : s.get(0);
	}

	private String number(Who who, UUID id) {
		List<Map<String, Object>> rows = jdbc
			.queryForList("SELECT phone_number, iv FROM " + who.table + " WHERE id = ?", id);
		if (rows.isEmpty() || rows.get(0).get("phone_number") == null) {
			return null;
		}
		try {
			String plain = encrypt.decrypt((String) rows.get(0).get("phone_number"),
					Base64.getDecoder().decode((String) rows.get(0).get("iv")));
			return nigerian(plain);
		}
		catch (Exception e) {
			return null;
		}
	}

	/**
	 * "0803 123 4567", "234803...", "+234 803..." → "+2348031234567". Null if not a phone
	 * number.
	 */
	static String nigerian(String raw) {
		if (raw == null) {
			return null;
		}
		String d = raw.replaceAll("[\\s()-]", "");
		if (d.startsWith("+")) {
			d = d.substring(1);
		}
		else if (d.startsWith("00")) {
			d = d.substring(2);
		}
		else if (d.startsWith("0") && d.length() == 11) {
			d = "234" + d.substring(1);
		}
		if (!d.matches("\\d{10,15}")) {
			return null;
		}
		if (d.startsWith("234") && d.length() != 13) {
			return null;
		}
		return "+" + d;
	}

}
