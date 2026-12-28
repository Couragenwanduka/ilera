package com.hospitalManagement.demo.pharmacy;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes the near miss in its own transaction, so it stays when the prescription is
 * refused.
 */
@Component
public class HoldLog {

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public HoldLog(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void record(UUID patientId, UUID doctorId, UUID medicineId, String reason) {
		jdbc.update("""
				INSERT INTO prescription_hold (id, patient_id, doctor_id, medicine_id, reason, held_at)
				VALUES (?, ?, ?, ?, ?, ?)
				""", UUID.randomUUID(), patientId, doctorId, medicineId,
				reason.length() > 300 ? reason.substring(0, 300) : reason, OffsetDateTime.now(clock));
	}

}
