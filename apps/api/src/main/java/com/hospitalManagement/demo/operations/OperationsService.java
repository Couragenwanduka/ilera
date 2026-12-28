package com.hospitalManagement.demo.operations;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.forecasts.ForecastService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.schedule.ScheduleService;

import jakarta.validation.constraints.NotNull;

/**
 * The admin's view of the day: bookings by hour and clinic, what needs a person, every
 * booking with its problems, moving a booking, and patient accounts (never records).
 */
@Service
public class OperationsService {

	/** Clinic visits are 30 minutes. */
	static final int SLOT_MINUTES = 30;

	/** How far ahead the overview looks for clashes and bookings inside time off. */
	static final int LOOK_AHEAD_DAYS = 14;

	public record Overview(LocalDate day, int booked, int arrived, int seen, int mayNotCome, int staffNotJoined,
			Map<Integer, Integer> bookedByHour, Map<Integer, Integer> arrivedByHour, List<Clinic> clinics,
			List<Issue> issues) {
	}

	/** capacity is the doctors' 30-minute slots today, less time off. */
	public record Clinic(String name, int doctors, int booked, int capacity) {
	}

	/** kind: CLASH, IN_TIME_OFF, NOT_JOINED, RESULTS_WAITING. */
	public record Issue(String kind, String text, LocalDate day, int count) {
	}

	public record VisitRow(UUID appointmentId, LocalDate day, LocalTime time, UUID patientId, String patient,
			String hospitalNumber, UUID doctorId, String doctor, String department, String status, String visitStatus,
			boolean clash, boolean inTimeOff, boolean mayNotCome) {
	}

	public record Move(@NotNull UUID doctorId, @NotNull LocalDate date, @NotNull LocalTime time) {
	}

	/**
	 * An account line: no record, no address, and only the last two digits of the phone.
	 */
	public record Account(UUID id, String name, String hospitalNumber, String phoneEnd, boolean hasApp,
			LocalDate joined, OffsetDateTime lastVisit) {
	}

	public record Accounts(long total, long joinedThisWeek, long withoutApp, List<Account> accounts) {
	}

	/**
	 * A read-only description of who can do what, kept in step with SecurityConfig by
	 * hand.
	 */
	public record Rule(String action, String note, Map<String, String> byRole) {
	}

	private final JdbcTemplate jdbc;

	private final ForecastService forecasts;

	private final ScheduleService schedule;

	private final PatientRepository patients;

	private final PatientService patientService;

	private final Clock clock;

	public OperationsService(JdbcTemplate jdbc, ForecastService forecasts, ScheduleService schedule,
			PatientRepository patients, PatientService patientService, Clock clock) {
		this.jdbc = jdbc;
		this.forecasts = forecasts;
		this.schedule = schedule;
		this.patients = patients;
		this.patientService = patientService;
		this.clock = clock;
	}

	public Overview overview() {
		LocalDate today = today();
		OffsetDateTime dayStart = today.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
		Map<Integer, Integer> bookedByHour = new LinkedHashMap<>();
		Map<Integer, Integer> arrivedByHour = new LinkedHashMap<>();
		jdbc.query("""
				SELECT extract(hour FROM appointment_time)::int, count(*) FROM appointment
				WHERE appointment_date = ? AND status <> 'CANCELLED' GROUP BY 1 ORDER BY 1
				""", rs -> {
			bookedByHour.put(rs.getInt(1), rs.getInt(2));
		}, today);
		int[] arrived = new int[2];
		jdbc.query("""
				SELECT extract(hour FROM arrived_at AT TIME ZONE 'Africa/Lagos')::int, count(*),
				    count(*) FILTER (WHERE status = 'DONE')
				FROM visit WHERE arrived_at >= ? AND arrived_at < ? GROUP BY 1 ORDER BY 1
				""", rs -> {
			arrivedByHour.put(rs.getInt(1), rs.getInt(2));
			arrived[0] += rs.getInt(2);
			arrived[1] += rs.getInt(3);
		}, dayStart, dayStart.plusDays(1));
		int booked = bookedByHour.values().stream().mapToInt(Integer::intValue).sum();
		int mayNotCome = (int) forecasts.missed().bookings().stream().filter(b -> b.remind()).count();
		int notJoined = notJoined();

		List<Issue> issues = new ArrayList<>();
		jdbc.query("""
				SELECT a.appointment_date, 'Dr ' || d.last_name, a.appointment_time, count(*)
				FROM appointment a JOIN doctor d ON d.id = a.doctors_id
				WHERE a.appointment_date BETWEEN ? AND ? AND a.status IN ('PENDING', 'CONFIRMED')
				GROUP BY 1, 2, 3, a.doctors_id HAVING count(*) > 1 ORDER BY 1, 3
				""", rs -> {
			issues.add(new Issue("CLASH",
					rs.getString(2) + " has " + rs.getInt(4) + " patients at " + rs.getObject(3, LocalTime.class),
					rs.getObject(1, LocalDate.class), rs.getInt(4)));
		}, today, today.plusDays(LOOK_AHEAD_DAYS));
		jdbc.query(
				"""
						SELECT o.day, 'Dr ' || d.last_name, o.starts, o.ends, count(a.id)
						FROM doctor_time_off o JOIN doctor d ON d.id = o.doctor_id
						JOIN appointment a ON a.doctors_id = o.doctor_id AND a.appointment_date = o.day
						    AND a.appointment_time >= o.starts AND a.appointment_time < o.ends AND a.status IN ('PENDING', 'CONFIRMED')
						WHERE o.day BETWEEN ? AND ? GROUP BY o.id, o.day, d.last_name, o.starts, o.ends ORDER BY o.day, o.starts
						""",
				rs -> {
					issues.add(new Issue("IN_TIME_OFF",
							rs.getString(2) + " is off " + rs.getObject(3, LocalTime.class) + "–"
									+ rs.getObject(4, LocalTime.class) + " with " + rs.getInt(5) + " still booked",
							rs.getObject(1, LocalDate.class), rs.getInt(5)));
				}, today, today.plusDays(LOOK_AHEAD_DAYS));
		if (notJoined > 0) {
			issues.add(new Issue("NOT_JOINED",
					notJoined + (notJoined == 1 ? " person has" : " people have") + " not chosen a PIN yet", null,
					notJoined));
		}
		Integer waiting = jdbc.queryForObject("""
				SELECT count(*) FROM lab_result WHERE signed_at IS NULL AND reported_at < ?
				""", Integer.class, OffsetDateTime.now(clock).minusHours(24));
		if (waiting != null && waiting > 0) {
			issues.add(new Issue("RESULTS_WAITING", waiting + " lab " + (waiting == 1 ? "result has" : "results have")
					+ " waited over a day for a doctor's sign-off", null, waiting));
		}
		return new Overview(today, booked, arrived[0], arrived[1], mayNotCome, notJoined, bookedByHour, arrivedByHour,
				clinics(today), issues);
	}

	/**
	 * Every booking on one day. Reasons for the visit are left out: the admin does not
	 * need them.
	 */
	public List<VisitRow> visits(LocalDate day) {
		var remind = forecasts.missed()
			.bookings()
			.stream()
			.filter(b -> b.remind())
			.map(b -> b.appointmentId())
			.toList();
		return jdbc.query(
				"""
						SELECT a.id, a.appointment_date, a.appointment_time, p.id, p.first_name || ' ' || coalesce(p.last_name, ''),
						    p.hospital_number, d.id, 'Dr ' || d.last_name, d.department, a.status, v.status,
						    (SELECT count(*) FROM appointment x WHERE x.doctors_id = a.doctors_id AND x.appointment_date = a.appointment_date
						        AND x.appointment_time = a.appointment_time AND x.status IN ('PENDING', 'CONFIRMED')) > 1
						        AND a.status IN ('PENDING', 'CONFIRMED'),
						    EXISTS (SELECT 1 FROM doctor_time_off o WHERE o.doctor_id = a.doctors_id AND o.day = a.appointment_date
						        AND a.appointment_time >= o.starts AND a.appointment_time < o.ends) AND a.status IN ('PENDING', 'CONFIRMED')
						FROM appointment a JOIN patients p ON p.id = a.patient_id JOIN doctor d ON d.id = a.doctors_id
						LEFT JOIN visit v ON v.appointment_id = a.id
						WHERE a.appointment_date = ?
						ORDER BY a.appointment_time, d.last_name
						""",
				(rs, i) -> {
					UUID id = rs.getObject(1, UUID.class);
					return new VisitRow(id, rs.getObject(2, LocalDate.class), rs.getObject(3, LocalTime.class),
							rs.getObject(4, UUID.class), rs.getString(5).trim(), rs.getString(6),
							rs.getObject(7, UUID.class), rs.getString(8), rs.getString(9), rs.getString(10),
							rs.getString(11), rs.getBoolean(12), rs.getBoolean(13), remind.contains(id));
				}, day);
	}

	/**
	 * Moves a booking that has not happened yet, to a doctor in the same clinic. The
	 * usual rules apply: working hours, time off, and one patient per slot.
	 */
	@Transactional
	public VisitRow move(UUID appointmentId, Move in) {
		List<Object[]> a = jdbc.query("""
				SELECT a.status, d.department, a.appointment_date, a.patient_id FROM appointment a
				JOIN doctor d ON d.id = a.doctors_id WHERE a.id = ? FOR UPDATE OF a
				""", (rs, i) -> new Object[] { rs.getString(1), rs.getString(2), rs.getObject(3, LocalDate.class),
				rs.getObject(4, UUID.class) }, appointmentId);
		if (a.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that booking.");
		}
		if (!"PENDING".equals(a.get(0)[0]) && !"CONFIRMED".equals(a.get(0)[0])) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Only bookings that have not happened can be moved.");
		}
		Integer arrived = jdbc.queryForObject("SELECT count(*) FROM visit WHERE appointment_id = ?", Integer.class,
				appointmentId);
		if (arrived != null && arrived > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The patient has already checked in.");
		}
		List<Object[]> d = jdbc.query(
				"SELECT department, start_time, end_time FROM doctor WHERE id = ?", (rs, i) -> new Object[] {
						rs.getString(1), rs.getObject(2, LocalTime.class), rs.getObject(3, LocalTime.class) },
				in.doctorId());
		if (d.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that doctor.");
		}
		if (!((String) d.get(0)[0]).equalsIgnoreCase((String) a.get(0)[1])) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Move it to a doctor in the same clinic.");
		}
		OffsetDateTime when = in.date().atTime(in.time()).atZone(ClockConfig.LAGOS).toOffsetDateTime();
		if (when.isBefore(OffsetDateTime.now(clock))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick a time that has not passed.");
		}
		if (in.time().isBefore((LocalTime) d.get(0)[1]) || !in.time().isBefore((LocalTime) d.get(0)[2])) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"That is outside the doctor's hours, " + d.get(0)[1] + " to " + d.get(0)[2] + ".");
		}
		if (schedule.isOff(in.doctorId(), in.date(), in.time())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The doctor is away at that time.");
		}
		Integer taken = jdbc.queryForObject("""
				SELECT count(*) FROM appointment WHERE doctors_id = ? AND appointment_date = ? AND appointment_time = ?
				    AND status IN ('PENDING', 'CONFIRMED') AND id <> ?
				""", Integer.class, in.doctorId(), in.date(), in.time(), appointmentId);
		if (taken != null && taken > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The doctor already has a patient then.");
		}
		jdbc.update("""
				UPDATE appointment SET doctors_id = ?, appointment_date = ?, appointment_time = ?, updated_at = ?
				WHERE id = ?
				""", in.doctorId(), in.date(), in.time(), OffsetDateTime.now(clock).toLocalDateTime(), appointmentId);
		return visits(in.date()).stream()
			.filter(v -> v.appointmentId().equals(appointmentId))
			.findFirst()
			.orElseThrow();
	}

	/** For the audit log. */
	public UUID patientOfAppointment(UUID appointmentId) {
		List<UUID> p = jdbc.queryForList("SELECT patient_id FROM appointment WHERE id = ?", UUID.class, appointmentId);
		return p.isEmpty() ? null : p.get(0);
	}

	/** Patient accounts, 50 at a time, newest first, or a search by name or number. */
	public Accounts accounts(String q, int page) {
		List<Patient> found;
		if (q != null && q.trim().length() >= 2) {
			found = patients.search("%" + q.trim().toLowerCase().replace("%", "").replace("_", "") + "%",
					PageRequest.of(Math.max(page, 0), 50));
		}
		else {
			found = patients.findAll(PageRequest.of(Math.max(page, 0), 50,
					org.springframework.data.domain.Sort.by("createdAt")
						.descending()
						.and(org.springframework.data.domain.Sort.by("hospitalNumber").descending())))
				.getContent();
		}
		Map<UUID, OffsetDateTime> last = new java.util.HashMap<>();
		if (!found.isEmpty()) {
			jdbc.query("SELECT patient_id, max(arrived_at) FROM visit WHERE patient_id = ANY(?) GROUP BY 1", rs -> {
				last.put(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class));
			}, (Object) found.stream().map(Patient::getId).toArray(UUID[]::new));
		}
		List<Account> rows = found.stream().map(p -> {
			Patient open = patientService.decrypted(p);
			String name = (open.getFirstName() + " " + (open.getLastName() == null ? "" : open.getLastName())).trim();
			return new Account(open.getId(), name, open.getHospitalNumber(),
					com.hospitalManagement.demo.records.RecordService.phoneEnd(open.getPhoneNumber()),
					open.getPassword() != null, open.getCreatedAt(), last.get(open.getId()));
		}).toList();
		Long total = jdbc.queryForObject("SELECT count(*) FROM patients", Long.class);
		Long week = jdbc.queryForObject("SELECT count(*) FROM patients WHERE created_at >= ?", Long.class,
				today().minusDays(6));
		Long noApp = jdbc.queryForObject("SELECT count(*) FROM patients WHERE password IS NULL", Long.class);
		return new Accounts(total, week, noApp, rows);
	}

	/**
	 * What each role can do, as the API enforces it today. Changing it is a code change,
	 * on purpose.
	 */
	public List<Rule> roles() {
		String[] roles = { "PATIENT", "DOCTOR", "NURSE", "PHARMACIST", "LAB", "CREW", "ADMIN" };
		return List
			.of(rule("Book a visit", "for themselves", roles, "Own", "No", "No", "No", "No", "No", "Yes"),
					rule("Check in and add walk-ins", "at the front desk", roles, "No", "Yes", "Yes", "No", "No", "No",
							"Yes"),
					rule("Record vitals", "", roles, "No", "Yes", "Yes", "No", "No", "On the job", "No"),
					rule("Read medical records", "every open is in the activity log", roles, "Own", "Yes", "Yes",
							"Prescriptions", "Orders", "On the job", "No"),
					rule("Write a visit note", "only for the patient with them", roles, "No", "Yes", "No", "No", "No",
							"No", "No"),
					rule("Prescribe medicine", "", roles, "No", "Yes", "No", "No", "No", "No", "No"),
					rule("Check and hand out medicine", "a second pharmacist checks", roles, "No", "No", "No", "Yes",
							"No", "No", "No"),
					rule("Report lab results", "", roles, "No", "No", "No", "No", "Yes", "No", "No"),
					rule("Sign off results for the patient", "", roles, "No", "Yes", "No", "No", "No", "No", "No"),
					rule("Give a bed", "the bed manager", roles, "No", "Asks", "Marks clean", "No", "No", "No", "Yes"),
					rule("Discharge a patient", "", roles, "No", "Yes", "No", "No", "No", "No", "No"),
					rule("Add staff and setup codes", "", roles, "No", "No", "No", "No", "No", "No", "Yes"),
					rule("Read the activity log", "", roles, "No", "No", "No", "No", "No", "No", "Yes"));
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private List<Clinic> clinics(LocalDate day) {
		Map<String, int[]> out = new LinkedHashMap<>();
		jdbc.query(
				"""
						SELECT d.department, d.id, d.start_time, d.end_time,
						    (SELECT count(*) FROM appointment a WHERE a.doctors_id = d.id AND a.appointment_date = ? AND a.status <> 'CANCELLED'),
						    (SELECT coalesce(sum(extract(epoch FROM (o.ends - o.starts)) / 60), 0) FROM doctor_time_off o
						        WHERE o.doctor_id = d.id AND o.day = ?)
						FROM doctor d WHERE coalesce(d.is_available, true) ORDER BY d.department
						""",
				rs -> {
					int[] c = out.computeIfAbsent(rs.getString(1), k -> new int[3]);
					long minutes = java.time.Duration
						.between(rs.getObject(3, LocalTime.class), rs.getObject(4, LocalTime.class))
						.toMinutes();
					c[0]++;
					c[1] += rs.getInt(5);
					c[2] += (int) Math.max(0, (minutes - rs.getDouble(6)) / SLOT_MINUTES);
				}, day, day);
		return out.entrySet()
			.stream()
			.map(e -> new Clinic(e.getKey(), e.getValue()[0], e.getValue()[1], e.getValue()[2]))
			.toList();
	}

	private int notJoined() {
		Integer n = jdbc.queryForObject(
				"""
						SELECT (SELECT count(*) FROM doctor d WHERE NOT EXISTS (SELECT 1 FROM staff_pin p WHERE p.account_role = 'DOCTOR' AND p.account_id = d.id))
						     + (SELECT count(*) FROM staff s WHERE s.active AND NOT EXISTS (SELECT 1 FROM staff_pin p WHERE p.account_role = s.role AND p.account_id = s.id))
						""",
				Integer.class);
		return n == null ? 0 : n;
	}

	private static Rule rule(String action, String note, String[] roles, String... cells) {
		Map<String, String> by = new LinkedHashMap<>();
		for (int i = 0; i < roles.length; i++) {
			by.put(roles[i], cells[i]);
		}
		return new Rule(action, note, by);
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

}
