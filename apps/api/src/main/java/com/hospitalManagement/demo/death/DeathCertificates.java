package com.hospitalManagement.demo.death;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * A sample medical certificate of cause of death for this test app, in the international
 * layout. The doctor types the chain of causes; Ìlera never suggests one. It is signed
 * once and cannot be changed, like the death record it belongs to.
 */
@Service
public class DeathCertificates {

	public enum Manner {

		NATURAL, ACCIDENT, SELF_HARM, ASSAULT, PENDING_INVESTIGATION, UNDETERMINED

	}

	public enum Autopsy {

		NO, PLANNED, DONE

	}

	public enum Pregnancy {

		NOT_PREGNANT, PREGNANT, WITHIN_42_DAYS, UNKNOWN

	}

	/** One line of Part I: a condition and how long it lasted before death. */
	public record Cause(@Size(max = 300) String condition, @Size(max = 40) String interval) {
	}

	public record NewCertificate(@NotNull Cause a, Cause b, Cause c, Cause d, @Size(max = 600) String otherConditions,
			@NotNull Manner manner, @NotNull Autopsy autopsy, Pregnancy pregnancy,
			@NotBlank @Size(max = 20) String mdcnNumber) {
	}

	/** The causes are null for anyone who is not a doctor or nurse. */
	public record Certificate(String number, List<Cause> chain, String otherConditions, Manner manner, Autopsy autopsy,
			Pregnancy pregnancy, String doctorName, String mdcnNumber, OffsetDateTime certifiedAt) {
	}

	private final JdbcTemplate jdbc;

	private final StaffNames staffNames;

	private final Clock clock;

	public DeathCertificates(JdbcTemplate jdbc, StaffNames staffNames, Clock clock) {
		this.jdbc = jdbc;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	/** Null when no doctor has written it yet. */
	public Certificate get(UUID deathId, boolean clinical) {
		return jdbc.query("""
				SELECT number, cause_a, interval_a, cause_b, interval_b, cause_c, interval_c, cause_d, interval_d,
				    other_conditions, manner, autopsy, pregnancy, doctor_name, mdcn_number, certified_at
				FROM death_certificate WHERE death_id = ?
				""", (rs, i) -> {
			List<Cause> chain = new java.util.ArrayList<>();
			for (int k = 0; k < 4; k++) {
				String condition = rs.getString(2 + k * 2);
				if (condition != null) {
					chain.add(new Cause(condition, rs.getString(3 + k * 2)));
				}
			}
			String pregnancy = rs.getString(13);
			return new Certificate(rs.getString(1), clinical ? chain : null, clinical ? rs.getString(10) : null,
					Manner.valueOf(rs.getString(11)), Autopsy.valueOf(rs.getString(12)),
					pregnancy == null ? null : Pregnancy.valueOf(pregnancy), rs.getString(14), rs.getString(15),
					rs.getObject(16, OffsetDateTime.class));
		}, deathId).stream().findFirst().orElse(null);
	}

	@Transactional
	public Certificate certify(UUID deathId, NewCertificate in, UUID doctor) {
		if (jdbc.queryForList("SELECT id FROM death_record WHERE id = ?", UUID.class, deathId).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that death record.");
		}
		String a = clean(in.a());
		String b = clean(in.b());
		String c = clean(in.c());
		String d = clean(in.d());
		if (a == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Write the condition that led directly to death in (a).");
		}
		if ((c != null && b == null) || (d != null && c == null)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Fill the lines in order: (b) before (c), and (c) before (d).");
		}
		try {
			jdbc.update(
					"""
							INSERT INTO death_certificate (death_id, cause_a, interval_a, cause_b, interval_b, cause_c, interval_c,
							    cause_d, interval_d, other_conditions, manner, autopsy, pregnancy, certified_by, doctor_name,
							    mdcn_number, certified_at)
							VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
							""",
					deathId, a, interval(in.a(), a), b, interval(in.b(), b), c, interval(in.c(), c), d,
					interval(in.d(), d), blankToNull(in.otherConditions()), in.manner().name(), in.autopsy().name(),
					in.pregnancy() == null ? null : in.pregnancy().name(), doctor, staffNames.of(doctor),
					in.mdcnNumber().trim(), OffsetDateTime.now(clock));
		}
		catch (DuplicateKeyException e) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"A certificate is already signed for this death. It cannot be changed.");
		}
		return get(deathId, true);
	}

	private static String clean(Cause c) {
		return c == null ? null : blankToNull(c.condition());
	}

	private static String interval(Cause c, String condition) {
		return condition == null ? null : blankToNull(c.interval());
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
