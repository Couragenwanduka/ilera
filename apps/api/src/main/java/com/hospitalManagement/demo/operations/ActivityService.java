package com.hospitalManagement.demo.operations;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.config.ClockConfig;

/**
 * The audit log, read only, in plain words. Shows who, what, which patient (name and
 * number only) and from where. Never anything from a record.
 */
@Service
public class ActivityService {

	public enum Kind {

		RECORDS, MEDICINE, ACCESS, OTHER

	}

	public record Line(long id, OffsetDateTime at, String who, String role, String what, String method, String path,
			int status, String patient, String hospitalNumber, String from, Kind kind) {
	}

	public record Day(LocalDate day, int total, int[] byHour, List<Line> lines) {
	}

	/** At most this many lines in the list; the CSV has them all. */
	static final int LIST_LIMIT = 500;

	private static final Pattern ID = Pattern
		.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?<=/)\\d+(?=/|$)");

	/**
	 * Plain words for the requests people make most. Anything else shows its method and
	 * path.
	 */
	private static final Map<String, String> WORDS = Map.ofEntries(
			Map.entry("GET /api/records/{id}", "Opened a patient record"),
			Map.entry("GET /api/patients/{id}", "Opened a patient account"),
			Map.entry("POST /api/records/{id}/allergies", "Added an allergy"),
			Map.entry("POST /api/visits/check-in", "Checked a patient in"),
			Map.entry("POST /api/visits/walk-in", "Added a walk-in"),
			Map.entry("POST /api/visits/{id}/vitals", "Recorded vitals"),
			Map.entry("POST /api/visits/{id}/start", "Called a patient in"),
			Map.entry("POST /api/visits/{id}/finish", "Finished a visit"),
			Map.entry("PUT /api/visits/{id}/note", "Saved a visit note"),
			Map.entry("POST /api/prescriptions", "Prescribed medicine"),
			Map.entry("POST /api/prescriptions/{id}/ready", "Checked a prescription"),
			Map.entry("POST /api/prescriptions/{id}/collect", "Handed out medicine"),
			Map.entry("POST /api/orders", "Ordered a test"),
			Map.entry("POST /api/results/{id}/sign", "Signed off a result"),
			Map.entry("POST /api/admissions", "Asked for a bed"),
			Map.entry("POST /api/admissions/{id}/discharge", "Discharged a patient"),
			Map.entry("POST /api/auth/staff-login", "Signed in with a PIN"),
			Map.entry("POST /api/auth/login", "Signed in"),
			Map.entry("POST /api/auth/staff-setup", "Chose a PIN with a setup code"),
			Map.entry("POST /api/admin/people", "Added a staff member"),
			Map.entry("POST /api/admin/appointments/{id}/move", "Moved a booking"));

	private static final String SELECT = """
			SELECT e.id, e.at, e.actor_id, e.actor_role, e.method, e.path, e.status, e.patient_id, e.ip,
			    p.first_name || ' ' || coalesce(p.last_name, ''), p.hospital_number
			FROM audit_event e LEFT JOIN patients p ON p.id = e.patient_id
			""";

	private final JdbcTemplate jdbc;

	public ActivityService(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	/** One Lagos day, newest first, optionally one kind or one patient. */
	public Day day(LocalDate day, Kind kind, UUID patientId) {
		int[] byHour = new int[24];
		int[] total = new int[1];
		jdbc.query("""
				SELECT extract(hour FROM at AT TIME ZONE 'Africa/Lagos')::int, count(*) FROM audit_event
				WHERE at >= ? AND at < ? GROUP BY 1
				""", rs -> {
			byHour[rs.getInt(1)] = rs.getInt(2);
			total[0] += rs.getInt(2);
		}, start(day), start(day.plusDays(1)));
		List<Raw> raw = jdbc.query(SELECT + """
				WHERE e.at >= ? AND e.at < ? AND (?::uuid IS NULL OR e.patient_id = ?)
				ORDER BY e.at DESC, e.id DESC
				""", ActivityService::raw, start(day), start(day.plusDays(1)), patientId, patientId)
			.stream()
			.filter(r -> kind == null || r.kind == kind)
			.limit(LIST_LIMIT)
			.toList();
		return new Day(day, total[0], byHour, named(raw));
	}

	/** The whole day as CSV, oldest first, for keeping or for an auditor. */
	public String csv(LocalDate day) {
		List<Line> lines = named(jdbc.query(SELECT + " WHERE e.at >= ? AND e.at < ? ORDER BY e.at, e.id",
				ActivityService::raw, start(day), start(day.plusDays(1))));
		StringBuilder out = new StringBuilder("time,who,role,what,method,path,status,patient,hospital_number,from\n");
		for (Line l : lines) {
			out.append(String.join(",", cell(l.at().atZoneSameInstant(ClockConfig.LAGOS).toLocalTime().toString()),
					cell(l.who()), cell(l.role()), cell(l.what()), cell(l.method()), cell(l.path()),
					String.valueOf(l.status()), cell(l.patient()), cell(l.hospitalNumber()), cell(l.from())))
				.append('\n');
		}
		return out.toString();
	}

	static String describe(String method, String path) {
		String shape = method + " " + ID.matcher(path).replaceAll("{id}");
		if (shape.matches("POST /api/admin/people/[A-Z]+/\\{id\\}/setup-code")) {
			return "Made a setup code";
		}
		return WORDS.getOrDefault(shape, shape);
	}

	static Kind kind(String method, String path, UUID patient) {
		if (path.startsWith("/api/prescriptions") || path.startsWith("/api/medicines")
				|| path.startsWith("/api/pharmacy")) {
			return Kind.MEDICINE;
		}
		if (path.startsWith("/api/auth") || path.startsWith("/api/admin/people")) {
			return Kind.ACCESS;
		}
		if (patient != null && "GET".equals(method)) {
			return Kind.RECORDS;
		}
		return Kind.OTHER;
	}

	/**
	 * Quoted, and a leading = + - @ is defused so a spreadsheet never runs it as a
	 * formula.
	 */
	static String cell(String s) {
		if (s == null) {
			return "";
		}
		String safe = s.matches("^[=+\\-@].*") ? "'" + s : s;
		return "\"" + safe.replace("\"", "\"\"") + "\"";
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private record Raw(long id, OffsetDateTime at, UUID actor, String role, String method, String path, int status,
			UUID patientId, String ip, String patient, String number, Kind kind) {
	}

	private static Raw raw(ResultSet rs, int i) throws SQLException {
		UUID patient = rs.getObject(8, UUID.class);
		String method = rs.getString(5);
		String path = rs.getString(6);
		return new Raw(rs.getLong(1), rs.getObject(2, OffsetDateTime.class), rs.getObject(3, UUID.class),
				rs.getString(4), method, path, rs.getInt(7), patient, rs.getString(9),
				patient == null ? null : rs.getString(10).trim(), rs.getString(11), kind(method, path, patient));
	}

	private List<Line> named(List<Raw> raw) {
		Map<UUID, String> names = new HashMap<>();
		UUID[] ids = raw.stream().map(Raw::actor).filter(Objects::nonNull).distinct().toArray(UUID[]::new);
		if (ids.length > 0) {
			for (String q : List.of("SELECT id, 'Dr ' || first_name || ' ' || last_name FROM doctor WHERE id = ANY(?)",
					"SELECT id, first_name || ' ' || last_name FROM staff WHERE id = ANY(?)",
					"SELECT id, first_name || ' ' || last_name FROM admin WHERE id = ANY(?)")) {
				jdbc.query(q, rs -> {
					names.put(rs.getObject(1, UUID.class), rs.getString(2));
				}, (Object) ids);
			}
		}
		return raw.stream()
			.map(r -> new Line(r.id, r.at, who(r, names), r.role, describe(r.method, r.path), r.method, r.path,
					r.status, r.patient, r.number, r.ip, r.kind))
			.toList();
	}

	/**
	 * Patients are not named as actors here: the patient column already says whose record
	 * it is.
	 */
	private static String who(Raw r, Map<UUID, String> names) {
		if (r.actor == null) {
			return "Not signed in";
		}
		if ("PATIENT".equals(r.role)) {
			return "The patient";
		}
		return names.getOrDefault(r.actor, r.role);
	}

	private static OffsetDateTime start(LocalDate day) {
		return day.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
	}

}
