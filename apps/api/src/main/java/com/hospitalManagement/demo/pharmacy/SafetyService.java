package com.hospitalManagement.demo.pharmacy;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.config.ClockConfig;

/**
 * The pharmacy's view of the allergy check: how many prescriptions went through today,
 * and each one it stopped, with what the doctor prescribed next for that patient.
 */
@Service
public class SafetyService {

	public record Hold(UUID id, UUID patientId, String patient, String hospitalNumber, String medicine, String reason,
			String doctor, OffsetDateTime heldAt, String nextReference, OffsetDateTime nextAt) {
	}

	public record Safety(int prescribedToday, int heldToday, List<Hold> holds, String basis) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public SafetyService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public Safety today() {
		LocalDate day = LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		OffsetDateTime from = day.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
		Integer prescribed = jdbc.queryForObject("SELECT count(*) FROM prescription WHERE prescribed_at >= ?",
				Integer.class, from);
		Integer held = jdbc.queryForObject("SELECT count(*) FROM prescription_hold WHERE held_at >= ?", Integer.class,
				from);
		List<Hold> holds = jdbc.query(
				"""
						SELECT h.id, p.id, p.first_name || ' ' || coalesce(p.last_name, ''), p.hospital_number,
						    m.name || ' ' || m.strength, h.reason, 'Dr ' || d.last_name, h.held_at, n.reference, n.prescribed_at
						FROM prescription_hold h JOIN patients p ON p.id = h.patient_id JOIN medicine m ON m.id = h.medicine_id
						JOIN doctor d ON d.id = h.doctor_id
						LEFT JOIN LATERAL (SELECT x.reference, x.prescribed_at FROM prescription x
						    WHERE x.patient_id = h.patient_id AND x.prescribed_at > h.held_at ORDER BY x.prescribed_at LIMIT 1) n ON true
						WHERE h.held_at >= ? ORDER BY h.held_at DESC LIMIT 100
						""",
				(rs, i) -> new Hold(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3).trim(),
						rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7),
						rs.getObject(8, OffsetDateTime.class), rs.getString(9), rs.getObject(10, OffsetDateTime.class)),
				from.minusDays(6));
		return new Safety(prescribed == null ? 0 : prescribed, held == null ? 0 : held, holds,
				"Only allergies written on the record are checked, against the medicine's name and allergy group. "
						+ "There are no dose or drug-interaction checks yet.");
	}

}
