package com.hospitalManagement.demo.models;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Period;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.visits.News2;
import com.hospitalManagement.demo.visits.VitalSigns;

/**
 * Rebuilds the de-identified copy in the research schema, the only data model training reads.
 *
 * <ul>
 * <li>Only patients whose latest MODEL_TRAINING answer is yes. A full rebuild each time, so a
 * patient who says no is gone after the next one.</li>
 * <li>pid is a keyed hash of the patient id. The key, RESEARCH_SECRET, stays out of the copy;
 * without it nobody can go from a pid back to a patient.</li>
 * <li>No names, contacts, addresses, hospital numbers or free text. Ages in 5-year bands.</li>
 * <li>Every date of a patient moves by the same whole number of weeks (1 to 26, either way), so
 * weekdays and gaps between dates survive but real dates do not.</li>
 * </ul>
 *
 * <p>
 * Not done yet: no check for rare combinations that could still point to one person (small
 * groups), and no separate database login for the research schema.
 */
@Service
public class DeidentifiedCopy {

	private final JdbcTemplate jdbc;

	private final Clock clock;

	private final String secret;

	public DeidentifiedCopy(JdbcTemplate jdbc, Clock clock, @Value("${research.secret:}") String secret) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.secret = secret;
	}

	public record Build(OffsetDateTime builtAt, int patients, int leftOut, int appointments, int readings, int stays) {
	}

	/** The last build, or null if there has been none. */
	@Transactional(readOnly = true)
	public Build last() {
		List<Build> b = jdbc.query("SELECT built_at, patients, left_out FROM research.build ORDER BY id DESC LIMIT 1",
				(rs, i) -> new Build(rs.getObject("built_at", OffsetDateTime.class), rs.getInt("patients"),
						rs.getInt("left_out"), count("research.appointment"), count("research.vitals"),
						count("research.stay")));
		return b.isEmpty() ? null : b.get(0);
	}

	@Transactional
	public Build rebuild(UUID by) {
		if (secret == null || secret.length() < 16) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
					"The de-identified copy is not set up on this server yet (RESEARCH_SECRET).");
		}
		jdbc.execute("TRUNCATE research.stay, research.vitals, research.appointment, research.patient");
		LocalDate today = LocalDate.now(clock.withZone(ClockConfig.LAGOS));

		record Who(UUID id, LocalDate born, String gender) {
		}
		List<Who> yes = jdbc.query("""
				SELECT p.id, p.date_of_birth, p.gender
				FROM patients p
				JOIN LATERAL (SELECT granted FROM patient_consent c
				              WHERE c.patient_id = p.id AND c.kind = 'MODEL_TRAINING'
				              ORDER BY recorded_at DESC LIMIT 1) last ON last.granted
				""", (rs, i) -> new Who(UUID.fromString(rs.getString("id")), rs.getObject("date_of_birth", LocalDate.class),
				rs.getString("gender")));
		Integer all = jdbc.queryForObject("SELECT count(*) FROM patients", Integer.class);

		Map<UUID, String> pid = new HashMap<>();
		Map<UUID, Integer> shift = new HashMap<>();
		Map<UUID, Integer> age = new HashMap<>();
		List<Object[]> patients = new ArrayList<>();
		for (Who w : yes) {
			byte[] mac = mac(w.id());
			pid.put(w.id(), Base64.getUrlEncoder().withoutPadding().encodeToString(mac).substring(0, 22));
			shift.put(w.id(), weeks(mac) * 7);
			Integer years = w.born() == null ? null : Period.between(w.born(), today).getYears();
			age.put(w.id(), years);
			patients.add(new Object[] { pid.get(w.id()), band(years), w.gender() });
		}
		jdbc.batchUpdate("INSERT INTO research.patient (pid, age_band, gender) VALUES (?, ?, ?)", patients);
		if (yes.isEmpty()) {
			return finish(by, 0, all == null ? 0 : all);
		}
		UUID[] ids = yes.stream().map(Who::id).toArray(UUID[]::new);

		List<Object[]> appts = new ArrayList<>();
		jdbc.query("""
				SELECT a.patient_id, a.appointment_date, a.appointment_time, a.created_at, a.status, d.specialization
				FROM appointment a JOIN doctor d ON d.id = a.doctors_id
				WHERE a.patient_id = ANY (?)
				""", rs -> {
			UUID p = UUID.fromString(rs.getString("patient_id"));
			LocalDate day = rs.getObject("appointment_date", LocalDate.class);
			Timestamp created = rs.getTimestamp("created_at");
			Integer lead = created == null ? null
					: (int) ChronoUnit.DAYS.between(created.toLocalDateTime().toLocalDate(), day);
			appts.add(new Object[] { pid.get(p), day.plusDays(shift.get(p)), day.getDayOfWeek().getValue(),
					rs.getTime("appointment_time").toLocalTime().getHour(), lead, rs.getString("specialization"),
					rs.getString("status") });
		}, (Object) ids);
		jdbc.batchUpdate("INSERT INTO research.appointment (pid, day, weekday, hour, lead_days, specialty, status)"
				+ " VALUES (?, ?, ?, ?, ?, ?, ?)", appts);

		List<Object[]> readings = new ArrayList<>();
		jdbc.query("""
				SELECT v.patient_id, v.recorded_at, v.systolic, v.diastolic, v.pulse, v.temperature, v.spo2, v.resp_rate,
				       v.on_oxygen, v.consciousness,
				       EXISTS (SELECT 1 FROM admission a WHERE a.patient_id = v.patient_id AND a.status <> 'CANCELLED'
				               AND a.requested_at >= v.recorded_at
				               AND a.requested_at < v.recorded_at + interval '2 days') AS admitted
				FROM vital_signs v
				WHERE v.sent AND v.patient_id = ANY (?)
				  AND v.visit_id IS NOT NULL -- the models learn from clinic readings; ward obs are a different group
				""", rs -> {
			UUID p = UUID.fromString(rs.getString("patient_id"));
			ZonedDateTime at = rs.getObject("recorded_at", OffsetDateTime.class).atZoneSameInstant(ClockConfig.LAGOS);
			VitalSigns s = new VitalSigns();
			s.setSystolic((Integer) rs.getObject("systolic"));
			s.setDiastolic((Integer) rs.getObject("diastolic"));
			s.setPulse((Integer) rs.getObject("pulse"));
			s.setTemperature((BigDecimal) rs.getObject("temperature"));
			s.setSpo2((Integer) rs.getObject("spo2"));
			s.setRespRate((Integer) rs.getObject("resp_rate"));
			s.setOnOxygen((Boolean) rs.getObject("on_oxygen"));
			String c = rs.getString("consciousness");
			s.setConsciousness(c == null ? null : VitalSigns.Consciousness.valueOf(c));
			News2.Result r = News2.score(s, age.get(p));
			readings.add(new Object[] { pid.get(p), at.toLocalDate().plusDays(shift.get(p)), at.getHour(), s.getSystolic(),
					s.getDiastolic(), s.getPulse(), s.getTemperature(), s.getSpo2(), s.getRespRate(), s.getOnOxygen(), c,
					r.complete() ? r.score() : null, rs.getBoolean("admitted") });
		}, (Object) ids);
		jdbc.batchUpdate("""
				INSERT INTO research.vitals (pid, taken_on, hour, systolic, diastolic, pulse, temperature, spo2, resp_rate,
				                             on_oxygen, consciousness, news2, admitted_within_2_days)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				""", readings);

		List<Object[]> stays = new ArrayList<>();
		jdbc.query("""
				SELECT a.patient_id, w.code, a.admitted_at, a.discharged_at, a.expected_discharge, a.status
				FROM admission a JOIN ward w ON w.id = a.ward_id
				WHERE a.admitted_at IS NOT NULL AND a.patient_id = ANY (?)
				""", rs -> {
			UUID p = UUID.fromString(rs.getString("patient_id"));
			LocalDate in = rs.getObject("admitted_at", OffsetDateTime.class).atZoneSameInstant(ClockConfig.LAGOS).toLocalDate();
			OffsetDateTime outAt = rs.getObject("discharged_at", OffsetDateTime.class);
			LocalDate expected = rs.getObject("expected_discharge", LocalDate.class);
			stays.add(new Object[] { pid.get(p), rs.getString("code"), in.plusDays(shift.get(p)),
					outAt == null ? null
							: (int) ChronoUnit.DAYS.between(in, outAt.atZoneSameInstant(ClockConfig.LAGOS).toLocalDate()),
					expected == null ? null : (int) ChronoUnit.DAYS.between(in, expected), rs.getString("status") });
		}, (Object) ids);
		jdbc.batchUpdate("INSERT INTO research.stay (pid, ward, admitted_on, nights, expected_nights, status)"
				+ " VALUES (?, ?, ?, ?, ?, ?)", stays);

		return finish(by, yes.size(), (all == null ? 0 : all) - yes.size());
	}

	private Build finish(UUID by, int patients, int leftOut) {
		jdbc.update("INSERT INTO research.build (built_at, built_by, patients, left_out) VALUES (?, ?, ?, ?)",
				OffsetDateTime.now(clock), by, patients, leftOut);
		return last();
	}

	private int count(String table) {
		Integer n = jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
		return n == null ? 0 : n;
	}

	private byte[] mac(UUID id) {
		try {
			Mac m = Mac.getInstance("HmacSHA256");
			m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
			return m.doFinal(id.toString().getBytes(StandardCharsets.UTF_8));
		}
		catch (java.security.GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

	/** 1 to 26 weeks, earlier or later, from the last bytes of the patient's hash. Never 0. */
	static int weeks(byte[] mac) {
		int n = Byte.toUnsignedInt(mac[mac.length - 1]) % 52;
		return n < 26 ? -(n + 1) : n - 25;
	}

	/** "35-39"; "90+"; null when the date of birth is unknown. */
	static String band(Integer years) {
		if (years == null) {
			return null;
		}
		if (years >= 90) {
			return "90+";
		}
		int from = years / 5 * 5;
		return from + "-" + (from + 4);
	}

}
