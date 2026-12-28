package com.hospitalManagement.demo.visits;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * "On the way": on the visit day the patient says they are coming, running late, or can't
 * come. Only what they say is kept, never where they are, and only for that day.
 */
@Service
public class OnTheWayService {

	public enum Reply {

		ON_WAY, LATE, CANT

	}

	/** One of my visits today, for the patient app. */
	public record MyVisit(UUID appointmentId, LocalTime time, String doctor, String department, String reply,
			Integer minutesAway, OffsetDateTime updatedAt) {
	}

	public record NewReply(@NotNull Reply status, @Min(0) @Max(600) Integer minutesAway) {
	}

	/** One patient still to come today, for the doctor. */
	public record Coming(UUID appointmentId, LocalTime time, UUID patientId, String patient, String hospitalNumber,
			String doctor, String department, String reply, Integer minutesAway, OffsetDateTime updatedAt,
			OffsetDateTime expectedAt, Integer lateBy, boolean arrived) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public OnTheWayService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	public List<MyVisit> mine(UUID patientId) {
		return jdbc.query("""
				SELECT a.id, a.appointment_time, 'Dr ' || d.first_name || ' ' || d.last_name, d.department,
				       r.status, r.minutes_away, r.updated_at
				FROM appointment a JOIN doctor d ON d.id = a.doctors_id
				LEFT JOIN visit_day_reply r ON r.appointment_id = a.id
				WHERE a.patient_id = ? AND a.appointment_date = ? AND a.status IN ('PENDING', 'CONFIRMED')
				  AND NOT EXISTS (SELECT 1 FROM visit v WHERE v.appointment_id = a.id)
				ORDER BY a.appointment_time
				""",
				(rs, i) -> new MyVisit(rs.getObject(1, UUID.class), rs.getObject(2, LocalTime.class), rs.getString(3),
						rs.getString(4), rs.getString(5), (Integer) rs.getObject(6),
						rs.getObject(7, OffsetDateTime.class)),
				patientId, today());
	}

	@Transactional
	public MyVisit reply(UUID patientId, UUID appointmentId, NewReply in) {
		if (in.status() != Reply.CANT && in.minutesAway() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Say about how many minutes away you are.");
		}
		boolean open = mine(patientId).stream().anyMatch(v -> v.appointmentId().equals(appointmentId));
		if (!open) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This is not one of your visits today.");
		}
		jdbc.update("""
				INSERT INTO visit_day_reply (appointment_id, status, minutes_away, updated_at) VALUES (?, ?, ?, ?)
				ON CONFLICT (appointment_id) DO UPDATE SET status = EXCLUDED.status,
				    minutes_away = EXCLUDED.minutes_away, updated_at = EXCLUDED.updated_at
				""", appointmentId, in.status().name(), in.status() == Reply.CANT ? null : in.minutesAway(),
				OffsetDateTime.now(clock));
		return mine(patientId).stream().filter(v -> v.appointmentId().equals(appointmentId)).findFirst().orElseThrow();
	}

	/** What patients said is kept for their visit day only. */
	@Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT1M")
	public void forgetEarlierDays() {
		jdbc.update("""
				DELETE FROM visit_day_reply r USING appointment a
				WHERE a.id = r.appointment_id AND a.appointment_date < ?
				""", today());
	}

	/**
	 * Patients still to come today, with what each has said: one doctor's, or everyone's
	 * when doctorId is null.
	 */
	public List<Coming> coming(UUID doctorId) {
		LocalDate day = today();
		return jdbc.query("""
				SELECT a.id, a.appointment_time, p.id, p.first_name || ' ' || p.last_name, p.hospital_number,
				       r.status, r.minutes_away, r.updated_at, v.id IS NOT NULL,
				       'Dr ' || d.first_name || ' ' || d.last_name, d.department
				FROM appointment a JOIN patients p ON p.id = a.patient_id JOIN doctor d ON d.id = a.doctors_id
				LEFT JOIN visit_day_reply r ON r.appointment_id = a.id
				LEFT JOIN visit v ON v.appointment_id = a.id
				WHERE (CAST(? AS uuid) IS NULL OR a.doctors_id = ?) AND a.appointment_date = ?
				  AND a.status IN ('PENDING', 'CONFIRMED') AND (v.id IS NULL OR v.finished_at IS NULL)
				ORDER BY a.appointment_time, d.last_name
				""", (rs, i) -> {
			LocalTime time = rs.getObject(2, LocalTime.class);
			String reply = rs.getString(6);
			Integer minutes = (Integer) rs.getObject(7);
			OffsetDateTime updated = rs.getObject(8, OffsetDateTime.class);
			boolean arrived = rs.getBoolean(9);
			OffsetDateTime expected = null;
			Integer lateBy = null;
			if (!arrived && minutes != null && updated != null) {
				expected = updated.plusMinutes(minutes);
				OffsetDateTime slot = day.atTime(time).atZone(ClockConfig.LAGOS).toOffsetDateTime();
				lateBy = (int) Math.max(0, java.time.Duration.between(slot, expected).toMinutes());
			}
			return new Coming(rs.getObject(1, UUID.class), time, rs.getObject(3, UUID.class), rs.getString(4),
					rs.getString(5), rs.getString(10), rs.getString(11), arrived ? null : reply,
					arrived ? null : minutes, updated, expected, lateBy, arrived);
		}, doctorId, doctorId, day);
	}

}
