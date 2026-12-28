package com.hospitalManagement.demo.people;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.auth.StaffPinService;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffService;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Everyone who works here, in one list, and how they get their PIN: the admin makes a
 * one-time setup code, and the person chooses their own PIN with it. The admin never sees
 * or sets a PIN.
 */
@Service
public class PeopleService {

	static final Duration CODE_LIFE = Duration.ofHours(72);

	static final int CODE_TRIES = 5;

	/** No 0/O or 1/I/L, so a code read aloud is not misheard. */
	private static final String CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

	public record Person(String role, UUID id, String staffNumber, String name, String unit, boolean active,
			boolean joined, OffsetDateTime setupCodeUntil, String today) {
	}

	public record Directory(List<Person> people, Map<String, Long> byRole, long notJoined) {
	}

	public record NewPerson(@NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 80) String lastName,
			@NotNull Role role, @NotBlank @Size(max = 120) String unit, @NotBlank @Email @Size(max = 200) String email,
			@NotBlank @Size(max = 30) String phone) {
	}

	/** Shown once to the admin. Only the hash is kept. */
	public record SetupCode(String staffNumber, String code, OffsetDateTime expiresAt) {
	}

	public record Added(Person person, SetupCode setup) {
	}

	public record UseCode(@NotBlank String staffNumber, @NotBlank String code,
			@NotBlank @Pattern(regexp = "\\d{6}", message = "A PIN is 6 digits") String pin) {
	}

	private final JdbcTemplate jdbc;

	private final StaffService staffService;

	private final StaffPinService pins;

	private final PasswordEncoder encoder;

	private final Clock clock;

	private final SecureRandom random = new SecureRandom();

	private final String decoyHash;

	@jakarta.persistence.PersistenceContext
	private jakarta.persistence.EntityManager entityManager;

	public PeopleService(JdbcTemplate jdbc, StaffService staffService, StaffPinService pins, PasswordEncoder encoder,
			Clock clock) {
		this.jdbc = jdbc;
		this.staffService = staffService;
		this.pins = pins;
		this.encoder = encoder;
		this.clock = clock;
		this.decoyHash = encoder.encode("decoy-" + UUID.randomUUID());
	}

	/** A colleague to pick as the second person on a check: a name and role only. */
	public record Colleague(UUID id, String name, String role) {
	}

	/**
	 * Active doctors, nurses and admins, for second checks (a death, counted belongings).
	 * No contact details.
	 */
	public List<Colleague> colleagues() {
		return jdbc.query(
				"""
						SELECT id, 'Dr ' || first_name || ' ' || last_name, 'DOCTOR' FROM doctor WHERE coalesce(is_available, true)
						UNION ALL SELECT id, first_name || ' ' || last_name, role FROM staff WHERE active AND role = 'NURSE'
						UNION ALL SELECT id, first_name || ' ' || last_name, 'ADMIN' FROM admin
						ORDER BY 2
						""",
				(rs, i) -> new Colleague(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)));
	}

	public Directory directory() {
		OffsetDateTime now = OffsetDateTime.now(clock);
		LocalDate today = now.atZoneSameInstant(ClockConfig.LAGOS).toLocalDate();
		List<Person> out = new ArrayList<>();
		out.addAll(jdbc.query("""
				SELECT d.id, p.staff_number, d.first_name, d.last_name, d.department, coalesce(d.is_available, true),
				    c.expires_at, d.start_time, d.end_time,
				    (SELECT min(o.starts) FROM doctor_time_off o WHERE o.doctor_id = d.id AND o.day = ?),
				    (SELECT max(o.ends) FROM doctor_time_off o WHERE o.doctor_id = d.id AND o.day = ?)
				FROM doctor d
				LEFT JOIN staff_pin p ON p.account_role = 'DOCTOR' AND p.account_id = d.id
				LEFT JOIN staff_setup_code c ON c.account_role = 'DOCTOR' AND c.account_id = d.id AND c.expires_at > ?
				""", (rs, i) -> {
			LocalTime offFrom = rs.getObject(10, LocalTime.class);
			String day = offFrom != null ? "Off " + offFrom + "–" + rs.getObject(11, LocalTime.class) + " today"
					: "Clinic " + rs.getObject(8, LocalTime.class) + "–" + rs.getObject(9, LocalTime.class);
			return new Person("DOCTOR", rs.getObject(1, UUID.class), rs.getString(2),
					"Dr " + rs.getString(3) + " " + rs.getString(4), rs.getString(5), rs.getBoolean(6),
					rs.getString(2) != null, rs.getObject(7, OffsetDateTime.class), day);
		}, today, today, now));
		out.addAll(jdbc.query("""
				SELECT s.id, s.role, s.staff_number, s.first_name, s.last_name, s.unit, s.active, c.expires_at,
				    p.staff_number IS NOT NULL
				FROM staff s
				LEFT JOIN staff_pin p ON p.account_role = s.role AND p.account_id = s.id
				LEFT JOIN staff_setup_code c ON c.account_role = s.role AND c.account_id = s.id AND c.expires_at > ?
				""",
				(rs, i) -> new Person(rs.getString(2), rs.getObject(1, UUID.class), rs.getString(3),
						rs.getString(4) + " " + rs.getString(5), rs.getString(6), rs.getBoolean(7), rs.getBoolean(9),
						rs.getObject(8, OffsetDateTime.class), null),
				now));
		out.addAll(jdbc.query("""
				SELECT a.id, p.staff_number, a.first_name, a.last_name, c.expires_at
				FROM admin a
				LEFT JOIN staff_pin p ON p.account_role = 'ADMIN' AND p.account_id = a.id
				LEFT JOIN staff_setup_code c ON c.account_role = 'ADMIN' AND c.account_id = a.id AND c.expires_at > ?
				""",
				(rs, i) -> new Person("ADMIN", rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3) + " " + rs.getString(4), "Operations", true, rs.getString(2) != null,
						rs.getObject(5, OffsetDateTime.class), null),
				now));
		out.sort((a, b) -> a.name().compareToIgnoreCase(b.name()));
		Map<String, Long> byRole = out.stream().collect(Collectors.groupingBy(Person::role, Collectors.counting()));
		return new Directory(out, byRole, out.stream().filter(p -> p.active() && !p.joined()).count());
	}

	/**
	 * Nurses, pharmacists, crew and lab staff. Doctors are added with POST /api/doctor.
	 */
	@Transactional
	public Added add(NewPerson in, UUID by) {
		if (in.role() != Role.NURSE && in.role() != Role.PHARMACIST && in.role() != Role.CREW
				&& in.role() != Role.LAB) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Add nurses, pharmacists, crew and lab staff here. Doctors have their own form.");
		}
		String number = nextNumber();
		// The password is never used (staff sign in with the PIN); it is random so nobody
		// knows it.
		var s = staffService.create(new StaffService.NewStaff(number, in.firstName().trim(), in.lastName().trim(),
				in.role(), in.unit().trim(), in.email().trim(), in.phone().trim(), UUID.randomUUID().toString()));
		entityManager.flush(); // so the plain queries below see the new row
		SetupCode code = issue(number, in.role(), s.getId(), by);
		Person p = directory().people().stream().filter(x -> x.id().equals(s.getId())).findFirst().orElseThrow();
		return new Added(p, code);
	}

	/**
	 * A new code for someone who has not joined, or who forgot their PIN. The old code
	 * stops working.
	 */
	@Transactional
	public SetupCode setupCode(Role role, UUID id, UUID by) {
		String number = switch (role) {
			case DOCTOR, ADMIN -> {
				String table = role == Role.DOCTOR ? "doctor" : "admin";
				if (jdbc.queryForObject("SELECT count(*) FROM " + table + " WHERE id = ?", Integer.class, id) == 0) {
					throw notFound();
				}
				List<String> pin = jdbc.queryForList(
						"SELECT staff_number FROM staff_pin WHERE account_role = ? AND account_id = ?", String.class,
						role.name(), id);
				List<String> pending = jdbc.queryForList(
						"SELECT staff_number FROM staff_setup_code WHERE account_role = ? AND account_id = ?",
						String.class, role.name(), id);
				yield !pin.isEmpty() ? pin.get(0) : !pending.isEmpty() ? pending.get(0) : nextNumber();
			}
			case NURSE, PHARMACIST, CREW, LAB -> {
				List<Object[]> s = jdbc.query("SELECT staff_number, active FROM staff WHERE id = ? AND role = ?",
						(rs, i) -> new Object[] { rs.getString(1), rs.getBoolean(2) }, id, role.name());
				if (s.isEmpty()) {
					throw notFound();
				}
				if (!(Boolean) s.get(0)[1]) {
					throw new ResponseStatusException(HttpStatus.CONFLICT, "Turn this account back on first.");
				}
				yield (String) s.get(0)[0];
			}
			default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patients do not use staff PINs.");
		};
		return issue(number, role, id, by);
	}

	/**
	 * Turns a nurse, pharmacist, crew or lab account off or on. Off stops sign-in and any
	 * setup code.
	 */
	@Transactional
	public Person setActive(UUID staffId, boolean active) {
		if (jdbc.update("UPDATE staff SET active = ? WHERE id = ?", active, staffId) == 0) {
			throw notFound();
		}
		if (!active) {
			jdbc.update("DELETE FROM staff_setup_code WHERE account_id = ?", staffId);
		}
		return directory().people().stream().filter(x -> x.id().equals(staffId)).findFirst().orElseThrow();
	}

	/**
	 * The new staff member chooses their PIN. A wrong or unknown code gets one answer,
	 * after the same bcrypt work, so the reply does not say which staff numbers exist.
	 */
	@Transactional(noRollbackFor = ResponseStatusException.class)
	public void useCode(UseCode in) {
		String number = StaffPinService.normalise(in.staffNumber());
		String code = in.code().trim().toUpperCase().replace(" ", "").replace("-", "");
		List<Object[]> rows = jdbc.query("""
				SELECT account_role, account_id, code_hash, expires_at, attempts FROM staff_setup_code
				WHERE staff_number = ? FOR UPDATE
				""", (rs, i) -> new Object[] { rs.getString(1), rs.getObject(2, UUID.class), rs.getString(3),
				rs.getObject(4, OffsetDateTime.class), rs.getInt(5) }, number);
		if (rows.isEmpty()) {
			encoder.matches(code, decoyHash);
			throw wrongCode();
		}
		Object[] r = rows.get(0);
		if (!((OffsetDateTime) r[3]).isAfter(OffsetDateTime.now(clock))) {
			throw wrongCode();
		}
		if (!encoder.matches(code, (String) r[2])) {
			if ((Integer) r[4] + 1 >= CODE_TRIES) {
				// Cancelled, but the row stays so the person keeps their staff number.
				jdbc.update(
						"UPDATE staff_setup_code SET attempts = attempts + 1, expires_at = ? WHERE staff_number = ?",
						OffsetDateTime.now(clock), number);
			}
			else {
				jdbc.update("UPDATE staff_setup_code SET attempts = attempts + 1 WHERE staff_number = ?", number);
			}
			throw wrongCode();
		}
		pins.setPin(number, Role.valueOf((String) r[0]), (UUID) r[1], in.pin());
		jdbc.update("DELETE FROM staff_setup_code WHERE staff_number = ?", number);
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private SetupCode issue(String number, Role role, UUID id, UUID by) {
		StringBuilder code = new StringBuilder();
		for (int i = 0; i < 8; i++) {
			code.append(CODE_LETTERS.charAt(random.nextInt(CODE_LETTERS.length())));
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		OffsetDateTime until = now.plus(CODE_LIFE);
		jdbc.update("DELETE FROM staff_setup_code WHERE staff_number = ? OR (account_role = ? AND account_id = ?)",
				number, role.name(), id);
		jdbc.update(
				"""
						INSERT INTO staff_setup_code (staff_number, account_role, account_id, code_hash, expires_at, created_by, created_at)
						VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				number, role.name(), id, encoder.encode(code.toString()), until, by, now);
		return new SetupCode(number, code.substring(0, 4) + "-" + code.substring(4), until);
	}

	/** ENU-1000 and up, skipping any number already taken. */
	private String nextNumber() {
		while (true) {
			Long n = jdbc.queryForObject("SELECT nextval('staff_number_seq')", Long.class);
			String number = "ENU-" + n;
			Integer taken = jdbc.queryForObject(
					"""
							SELECT (SELECT count(*) FROM staff WHERE staff_number = ?) + (SELECT count(*) FROM staff_pin WHERE staff_number = ?)
							    + (SELECT count(*) FROM staff_setup_code WHERE staff_number = ?)
							""",
					Integer.class, number, number, number);
			if (taken == null || taken == 0) {
				return number;
			}
		}
	}

	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that person.");
	}

	private static ResponseStatusException wrongCode() {
		return new ResponseStatusException(HttpStatus.UNAUTHORIZED,
				"That staff ID and setup code do not match, or the code has run out. Ask the admin for a new one.");
	}

}
