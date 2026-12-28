package com.hospitalManagement.demo.schedule;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * A doctor's week: working hours, bookings, surgeries and time off. Time off blocks
 * booking (AppointmentService asks {@link #isOff}); bookings already inside it stay and
 * are listed.
 */
@Service
public class ScheduleService {

	public record Week(LocalDate from, LocalDate to, LocalTime startTime, LocalTime endTime, List<Booking> bookings,
			List<Surgery> surgeries, List<TimeOff> timeOff) {
	}

	public record Booking(UUID id, LocalDate day, LocalTime time, String patient, String hospitalNumber, String reason,
			String status) {
	}

	public record Surgery(UUID id, OffsetDateTime startsAt, OffsetDateTime endsAt, String procedure, String theatre,
			String patient, String status) {
	}

	public record TimeOff(UUID id, LocalDate day, LocalTime starts, LocalTime ends, String reason, int bookingsInside) {
	}

	public record NewTimeOff(@NotNull LocalDate day, @NotNull LocalTime starts, @NotNull LocalTime ends,
			@NotBlank @Size(max = 60) String reason) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public ScheduleService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	/**
	 * Monday to Sunday of the week holding {@code day} (this week when null), in Lagos
	 * time.
	 */
	public Week week(UUID doctorId, LocalDate day) {
		LocalDate from = (day == null ? LocalDate.now(clock.withZone(ClockConfig.LAGOS)) : day).with(DayOfWeek.MONDAY);
		LocalDate to = from.plusDays(6);
		LocalTime[] hours = jdbc.queryForObject("SELECT start_time, end_time FROM doctor WHERE id = ?",
				(rs, i) -> new LocalTime[] { rs.getObject(1, LocalTime.class), rs.getObject(2, LocalTime.class) },
				doctorId);
		List<Booking> bookings = jdbc.query("""
				SELECT a.id, a.appointment_date, a.appointment_time, p.first_name || ' ' || coalesce(p.last_name, ''),
				    p.hospital_number, a.reason, a.status
				FROM appointment a JOIN patients p ON p.id = a.patient_id
				WHERE a.doctors_id = ? AND a.appointment_date BETWEEN ? AND ? AND a.status <> 'CANCELLED'
				ORDER BY a.appointment_date, a.appointment_time
				""",
				(rs, i) -> new Booking(rs.getObject(1, UUID.class), rs.getObject(2, LocalDate.class),
						rs.getObject(3, LocalTime.class), rs.getString(4).trim(), rs.getString(5), rs.getString(6),
						rs.getString(7)),
				doctorId, from, to);
		List<Surgery> surgeries = jdbc.query(
				"""
						SELECT s.id, s.starts_at, s.ends_at, s.procedure, t.name, p.first_name || ' ' || coalesce(p.last_name, ''), s.status
						FROM surgery s JOIN theatre t ON t.id = s.theatre_id JOIN patients p ON p.id = s.patient_id
						WHERE s.surgeon_id = ? AND s.status <> 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ?
						ORDER BY s.starts_at
						""",
				(rs, i) -> new Surgery(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class),
						rs.getObject(3, OffsetDateTime.class), rs.getString(4), rs.getString(5), rs.getString(6).trim(),
						rs.getString(7)),
				doctorId, startOf(from), startOf(to.plusDays(1)));
		return new Week(from, to, hours[0], hours[1], bookings, surgeries, timeOff(doctorId, from, to));
	}

	@Transactional
	public TimeOff addTimeOff(UUID doctorId, NewTimeOff in) {
		if (!in.ends().isAfter(in.starts())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The end time must be after the start time.");
		}
		if (in.day().isBefore(LocalDate.now(clock.withZone(ClockConfig.LAGOS)))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Time off cannot be in the past.");
		}
		Integer overlap = jdbc.queryForObject("""
				SELECT count(*) FROM doctor_time_off WHERE doctor_id = ? AND day = ? AND starts < ? AND ends > ?
				""", Integer.class, doctorId, in.day(), in.ends(), in.starts());
		if (overlap != null && overlap > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have time off then.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update("INSERT INTO doctor_time_off (id, doctor_id, day, starts, ends, reason) VALUES (?, ?, ?, ?, ?, ?)",
				id, doctorId, in.day(), in.starts(), in.ends(), in.reason().trim());
		return timeOff(doctorId, in.day(), in.day()).stream().filter(t -> t.id().equals(id)).findFirst().orElseThrow();
	}

	@Transactional
	public void removeTimeOff(UUID doctorId, UUID id) {
		if (jdbc.update("DELETE FROM doctor_time_off WHERE id = ? AND doctor_id = ?", id, doctorId) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that time off.");
		}
	}

	/** True when a booking at this time would fall in the doctor's time off. */
	public boolean isOff(UUID doctorId, LocalDate day, LocalTime time) {
		Integer n = jdbc.queryForObject(
				"SELECT count(*) FROM doctor_time_off WHERE doctor_id = ? AND day = ? AND starts <= ? AND ends > ?",
				Integer.class, doctorId, day, time, time);
		return n != null && n > 0;
	}

	/** Every time off between two days, for the booking screens to grey out. */
	public List<TimeOff> timeOff(UUID doctorId, LocalDate from, LocalDate to) {
		return jdbc.query("""
				SELECT o.id, o.day, o.starts, o.ends, o.reason,
				    (SELECT count(*) FROM appointment a WHERE a.doctors_id = o.doctor_id AND a.appointment_date = o.day
				        AND a.appointment_time >= o.starts AND a.appointment_time < o.ends
				        AND a.status IN ('PENDING', 'CONFIRMED'))
				FROM doctor_time_off o WHERE o.doctor_id = ? AND o.day BETWEEN ? AND ? ORDER BY o.day, o.starts
				""", (rs, i) -> new TimeOff(rs.getObject(1, UUID.class), rs.getObject(2, LocalDate.class),
				rs.getObject(3, LocalTime.class), rs.getObject(4, LocalTime.class), rs.getString(5), rs.getInt(6)),
				doctorId, from, to);
	}

	private static OffsetDateTime startOf(LocalDate day) {
		return day.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
	}

}
