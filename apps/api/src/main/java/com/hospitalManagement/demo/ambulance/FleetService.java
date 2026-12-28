package com.hospitalManagement.demo.ambulance;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * The admin's side of the fleet: who rides in which van, the crew rota, and planned
 * trips. Emergency jobs never depend on any of this: a van with no one on the rota can
 * still be sent.
 */
@Service
public class FleetService {

	/** Shift times, Lagos. A night shift starts on its date and ends the next morning. */
	static final LocalTime DAY_STARTS = LocalTime.of(8, 0);

	static final LocalTime NIGHT_STARTS = LocalTime.of(20, 0);

	static final int ROTA_DAYS_AHEAD = 56;

	static final List<String> VAN_OUT = List.of("DISPATCHED", "ON_SCENE", "TRANSPORTING", "AT_HOSPITAL");

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public FleetService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	// ---- Crew and vans
	// ----------------------------------------------------------------------

	public record CrewMember(UUID staffId, String name, String staffNumber, UUID vanId, String van,
			boolean onShiftNow) {
	}

	public record MoveCrew(UUID ambulanceId) {
	}

	@Transactional(readOnly = true)
	public List<CrewMember> crew() {
		LocalDate today = today();
		return jdbc.query(
				"""
						SELECT s.id, s.first_name || ' ' || s.last_name, s.staff_number, c.ambulance_id, a.call_sign
						FROM staff s LEFT JOIN ambulance_crew c ON c.staff_id = s.id LEFT JOIN ambulance a ON a.id = c.ambulance_id
						WHERE s.role = 'CREW' AND s.active ORDER BY s.first_name, s.last_name
						""",
				(rs, i) -> {
					UUID id = rs.getObject(1, UUID.class);
					return new CrewMember(id, rs.getString(2), rs.getString(3), rs.getObject(4, UUID.class),
							rs.getString(5), onShiftNow(id, today));
				});
	}

	/**
	 * Moves a crew member to another van, or off every van (ambulanceId null). Never
	 * while either van is out.
	 */
	@Transactional
	public List<CrewMember> move(UUID staffId, UUID ambulanceId) {
		List<String> role = jdbc.queryForList("SELECT role FROM staff WHERE id = ? AND active", String.class, staffId);
		if (role.isEmpty() || !"CREW".equals(role.get(0))) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that crew member.");
		}
		List<UUID> now = jdbc.queryForList("SELECT ambulance_id FROM ambulance_crew WHERE staff_id = ? FOR UPDATE",
				UUID.class, staffId);
		if (!now.isEmpty() && out(now.get(0))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Their van is on a job. Move them after it ends.");
		}
		if (ambulanceId != null) {
			if (jdbc.queryForObject("SELECT count(*) FROM ambulance WHERE id = ?", Integer.class, ambulanceId) == 0) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that van.");
			}
			if (out(ambulanceId)) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"That van is on a job. Move them after it ends.");
			}
			jdbc.update("""
					INSERT INTO ambulance_crew (staff_id, ambulance_id) VALUES (?, ?)
					ON CONFLICT (staff_id) DO UPDATE SET ambulance_id = EXCLUDED.ambulance_id
					""", staffId, ambulanceId);
		}
		else {
			jdbc.update("DELETE FROM ambulance_crew WHERE staff_id = ?", staffId);
		}
		return crew();
	}

	private boolean out(UUID vanId) {
		return jdbc
			.queryForObject("SELECT count(*) FROM ambulance_job WHERE ambulance_id = ? AND status IN ('DISPATCHED', "
					+ "'ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL')", Integer.class, vanId) > 0;
	}

	// ---- Rota
	// -------------------------------------------------------------------------------

	public record RotaRow(UUID staffId, String name, String van, Map<LocalDate, String> shifts) {
	}

	public record Rota(List<LocalDate> days, List<RotaRow> crew, String dayShift, String nightShift) {
	}

	public record SetShift(@NotNull UUID staffId, @NotNull LocalDate date,
			@NotNull @Pattern(regexp = "DAY|NIGHT|OFF") String shift) {
	}

	@Transactional(readOnly = true)
	public Rota rota(LocalDate from, int days) {
		LocalDate start = from == null ? today() : from;
		List<LocalDate> dates = new ArrayList<>();
		for (int i = 0; i < days; i++) {
			dates.add(start.plusDays(i));
		}
		Map<UUID, Map<LocalDate, String>> shifts = new HashMap<>();
		jdbc.query("SELECT staff_id, on_date, shift FROM crew_shift WHERE on_date BETWEEN ? AND ?", rs -> {
			shifts.computeIfAbsent(rs.getObject(1, UUID.class), k -> new LinkedHashMap<>())
				.put(rs.getObject(2, LocalDate.class), rs.getString(3));
		}, start, dates.get(dates.size() - 1));
		List<RotaRow> rows = crew().stream()
			.map(c -> new RotaRow(c.staffId(), c.name(), c.van(), shifts.getOrDefault(c.staffId(), Map.of())))
			.toList();
		return new Rota(dates, rows, DAY_STARTS + "–" + NIGHT_STARTS, NIGHT_STARTS + "–" + DAY_STARTS);
	}

	/** Sets one day for one person. OFF removes the row. Past days stay as they were. */
	@Transactional
	public Rota setShift(SetShift in, UUID by) {
		LocalDate today = today();
		if (in.date().isBefore(today)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Past days can't be changed.");
		}
		if (in.date().isAfter(today.plusDays(ROTA_DAYS_AHEAD))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The rota goes up to 8 weeks ahead.");
		}
		if (jdbc.queryForObject("SELECT count(*) FROM staff WHERE id = ? AND role = 'CREW' AND active", Integer.class,
				in.staffId()) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that crew member.");
		}
		if ("OFF".equals(in.shift())) {
			jdbc.update("DELETE FROM crew_shift WHERE staff_id = ? AND on_date = ?", in.staffId(), in.date());
		}
		else {
			// A night shift ends at 08:00, so the next day can't start with a day shift.
			if ("DAY".equals(in.shift()) && "NIGHT".equals(shiftOn(in.staffId(), in.date().minusDays(1)))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"They work the night before, until " + DAY_STARTS + ". Give them a rest day or another night.");
			}
			if ("NIGHT".equals(in.shift()) && "DAY".equals(shiftOn(in.staffId(), in.date().plusDays(1)))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"They work a day shift the morning after. Change that day first.");
			}
			jdbc.update("""
					INSERT INTO crew_shift (staff_id, on_date, shift, set_by, set_at) VALUES (?, ?, ?, ?, ?)
					ON CONFLICT (staff_id, on_date) DO UPDATE SET shift = EXCLUDED.shift, set_by = EXCLUDED.set_by,
					    set_at = EXCLUDED.set_at
					""", in.staffId(), in.date(), in.shift(), by, OffsetDateTime.now(clock));
		}
		return rota(today, 7);
	}

	private String shiftOn(UUID staffId, LocalDate date) {
		List<String> s = jdbc.queryForList("SELECT shift FROM crew_shift WHERE staff_id = ? AND on_date = ?",
				String.class, staffId, date);
		return s.isEmpty() ? null : s.get(0);
	}

	/**
	 * On a day shift today, a night shift that started today, or last night's shift still
	 * running.
	 */
	private boolean onShiftNow(UUID staffId, LocalDate today) {
		LocalTime now = OffsetDateTime.now(clock).atZoneSameInstant(ClockConfig.LAGOS).toLocalTime();
		String todays = shiftOn(staffId, today);
		if (now.isBefore(DAY_STARTS)) {
			return "NIGHT".equals(shiftOn(staffId, today.minusDays(1)));
		}
		return now.isBefore(NIGHT_STARTS) ? "DAY".equals(todays) : "NIGHT".equals(todays);
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	// ---- Planned trips
	// ----------------------------------------------------------------------

	public record NewTrip(@NotNull UUID patientId, @NotNull @Pattern(regexp = "HOME|TRANSFER|TEST") String kind,
			@NotNull OffsetDateTime pickupAt, @NotBlank @Size(max = 300) String fromPlace,
			@NotBlank @Size(max = 300) String toPlace, boolean andBack, @Size(max = 300) String needs) {
	}

	public record Trip(UUID id, String reference, UUID patientId, String patient, String kind, OffsetDateTime pickupAt,
			String fromPlace, String toPlace, boolean andBack, String needs, String status, String van,
			OffsetDateTime confirmedAt, OffsetDateTime doneAt, OffsetDateTime cancelledAt, String cancelReason,
			OffsetDateTime createdAt) {
	}

	public record Confirm(@NotNull UUID ambulanceId) {
	}

	public record Cancel(@Size(max = 300) String reason) {
	}

	/** Earliest a trip can be booked: the desk needs time to find a van and a nurse. */
	static final int BOOK_HOURS_AHEAD = 2;

	static final int BOOK_DAYS_AHEAD = 30;

	/** Two trips in one van are at least this far apart. */
	static final int TRIP_GAP_HOURS = 2;

	@Transactional
	public Trip book(NewTrip in, UUID bookedBy) {
		OffsetDateTime now = OffsetDateTime.now(clock);
		if (in.pickupAt().isBefore(now.plusHours(BOOK_HOURS_AHEAD))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick a time at least " + BOOK_HOURS_AHEAD
					+ " hours from now. For an emergency, ask for an ambulance.");
		}
		if (in.pickupAt().isAfter(now.plusDays(BOOK_DAYS_AHEAD))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trips can be booked up to 30 days ahead.");
		}
		if (jdbc.queryForObject("SELECT died_at IS NOT NULL FROM patients WHERE id = ?", Boolean.class,
				in.patientId())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This record is read only.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO ambulance_trip (id, patient_id, booked_by, kind, pickup_at, from_place, to_place, and_back, needs,
						    status, created_at)
						VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'REQUESTED', ?)
						""",
				id, in.patientId(), bookedBy, in.kind(), in.pickupAt(), in.fromPlace().trim(), in.toPlace().trim(),
				in.andBack(), in.needs() == null || in.needs().isBlank() ? null : in.needs().trim(), now);
		return trip(id);
	}

	/**
	 * The desk's list: waiting and confirmed trips, soonest first, then the last week's
	 * done and cancelled.
	 */
	@Transactional(readOnly = true)
	public List<Trip> desk() {
		OffsetDateTime since = OffsetDateTime.now(clock).minusDays(7);
		return trips("t.status IN ('REQUESTED', 'CONFIRMED') OR t.pickup_at >= ?", since);
	}

	@Transactional(readOnly = true)
	public List<Trip> forPatient(UUID patientId) {
		OffsetDateTime since = OffsetDateTime.now(clock).minusDays(30);
		return trips("t.patient_id = ? AND (t.status IN ('REQUESTED', 'CONFIRMED') OR t.pickup_at >= ?)", patientId,
				since);
	}

	@Transactional
	public Trip confirm(UUID id, UUID ambulanceId, UUID by) {
		Trip t = trip(id);
		if (!"REQUESTED".equals(t.status()) && !"CONFIRMED".equals(t.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This trip is already " + t.status().toLowerCase() + ".");
		}
		List<String> state = jdbc.queryForList("SELECT state FROM ambulance WHERE id = ?", String.class, ambulanceId);
		if (state.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that van.");
		}
		if ("OFF_ROAD".equals(state.get(0))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "That van is off the road.");
		}
		List<String> clash = jdbc.queryForList(
				"""
						SELECT reference FROM ambulance_trip
						WHERE ambulance_id = ? AND status = 'CONFIRMED' AND id <> ?
						    AND pickup_at > ?::timestamptz - make_interval(hours => ?) AND pickup_at < ?::timestamptz + make_interval(hours => ?)
						""",
				String.class, ambulanceId, id, t.pickupAt(), TRIP_GAP_HOURS, t.pickupAt(), TRIP_GAP_HOURS);
		if (!clash.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"That van has " + clash.get(0) + " within " + TRIP_GAP_HOURS + " hours. Pick another van.");
		}
		jdbc.update(
				"""
						UPDATE ambulance_trip SET status = 'CONFIRMED', ambulance_id = ?, confirmed_by = ?, confirmed_at = ? WHERE id = ?
						""",
				ambulanceId, by, OffsetDateTime.now(clock), id);
		return trip(id);
	}

	@Transactional
	public Trip done(UUID id) {
		int n = jdbc.update(
				"UPDATE ambulance_trip SET status = 'DONE', done_at = ? WHERE id = ? AND status = 'CONFIRMED'",
				OffsetDateTime.now(clock), id);
		if (n == 0) {
			trip(id);
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Only a confirmed trip can be marked done.");
		}
		return trip(id);
	}

	@Transactional
	public Trip cancel(UUID id, String reason, UUID by) {
		String why = reason == null || reason.isBlank() ? "Cancelled by the patient or family" : reason.trim();
		int n = jdbc.update("""
				UPDATE ambulance_trip SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = ?, cancel_reason = ?
				WHERE id = ? AND status IN ('REQUESTED', 'CONFIRMED')
				""", by, OffsetDateTime.now(clock), why, id);
		if (n == 0) {
			trip(id);
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This trip can't be cancelled now.");
		}
		return trip(id);
	}

	public UUID patientOf(UUID tripId) {
		return trip(tripId).patientId();
	}

	private Trip trip(UUID id) {
		List<Trip> t = trips("t.id = ?", id);
		if (t.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that trip.");
		}
		return t.get(0);
	}

	private List<Trip> trips(String where, Object... args) {
		return jdbc.query(
				"""
						SELECT t.id, t.reference, t.patient_id, p.first_name || ' ' || p.last_name, t.kind, t.pickup_at, t.from_place,
						    t.to_place, t.and_back, t.needs, t.status, a.call_sign, t.confirmed_at, t.done_at, t.cancelled_at,
						    t.cancel_reason, t.created_at
						FROM ambulance_trip t JOIN patients p ON p.id = t.patient_id LEFT JOIN ambulance a ON a.id = t.ambulance_id
						WHERE %s
						ORDER BY t.status NOT IN ('REQUESTED', 'CONFIRMED'), t.pickup_at
						"""
					.formatted(where),
				(rs, i) -> new Trip(rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class),
						rs.getString(4), rs.getString(5), rs.getObject(6, OffsetDateTime.class), rs.getString(7),
						rs.getString(8), rs.getBoolean(9), rs.getString(10), rs.getString(11), rs.getString(12),
						rs.getObject(13, OffsetDateTime.class), rs.getObject(14, OffsetDateTime.class),
						rs.getObject(15, OffsetDateTime.class), rs.getString(16),
						rs.getObject(17, OffsetDateTime.class)),
				args);
	}

}
