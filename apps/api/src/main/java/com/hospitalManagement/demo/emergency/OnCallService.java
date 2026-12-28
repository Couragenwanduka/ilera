package com.hospitalManagement.demo.emergency;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Who is on call at night, set by the admin. Stepping up in an emergency turns to them
 * when no doctor is working. Night runs from 18:00 on the date to 08:00 the next morning,
 * Lagos time.
 */
@Service
public class OnCallService {

	static final LocalTime STARTS = LocalTime.of(18, 0);

	static final LocalTime ENDS = LocalTime.of(8, 0);

	static final int DAYS_SHOWN = 14;

	/** Inside the night: after 18:00 or before 08:00. */
	static boolean covers(LocalTime t) {
		return !t.isBefore(STARTS) || t.isBefore(ENDS);
	}

	public record Night(LocalDate date, List<OnCallDoctor> doctors) {
	}

	public record OnCallDoctor(UUID id, String name, String specialization) {
	}

	public record SetNight(@NotNull LocalDate date, @NotNull @Size(max = 4) List<@NotNull UUID> doctorIds) {
	}

	public record Rota(String hours, List<Night> nights, List<OnCallDoctor> doctors) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public OnCallService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public Rota rota() {
		LocalDate today = LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		List<OnCallDoctor> all = jdbc.query("""
				SELECT id, 'Dr ' || last_name, specialization FROM doctor WHERE coalesce(is_available, true)
				ORDER BY last_name, first_name
				""", (rs, i) -> new OnCallDoctor(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)));
		List<Night> nights = new ArrayList<>();
		for (int i = 0; i < DAYS_SHOWN; i++) {
			LocalDate d = today.plusDays(i);
			nights.add(new Night(d, jdbc.query(
					"""
							SELECT d.id, 'Dr ' || d.last_name, d.specialization FROM doctor_on_call o JOIN doctor d ON d.id = o.doctor_id
							WHERE o.on_date = ? ORDER BY d.last_name
							""",
					(rs, n) -> new OnCallDoctor(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)), d)));
		}
		return new Rota(STARTS + "–" + ENDS, nights, all);
	}

	/**
	 * Replaces the doctors on call for one night. An empty list leaves nobody on call.
	 */
	@Transactional
	public Rota set(SetNight in, UUID by) {
		LocalDate today = LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		if (in.date().isBefore(today) || in.date().isAfter(today.plusDays(56))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Set nights from tonight up to 8 weeks ahead.");
		}
		for (UUID d : in.doctorIds()) {
			if (jdbc.queryForObject("SELECT count(*) FROM doctor WHERE id = ?", Integer.class, d) == 0) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that doctor.");
			}
		}
		jdbc.update("DELETE FROM doctor_on_call WHERE on_date = ?", in.date());
		OffsetDateTime now = OffsetDateTime.now(clock);
		in.doctorIds()
			.stream()
			.distinct()
			.forEach(d -> jdbc.update(
					"INSERT INTO doctor_on_call (on_date, doctor_id, set_by, set_at) VALUES (?, ?, ?, ?)", in.date(), d,
					by, now));
		return rota();
	}

}
