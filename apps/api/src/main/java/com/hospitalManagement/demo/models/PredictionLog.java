package com.hospitalManagement.demo.models;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.forecasts.ForecastService;
import com.hospitalManagement.demo.forecasts.ForecastViews;
import com.hospitalManagement.demo.visits.News2;
import com.hospitalManagement.demo.visits.VitalSigns;

import tools.jackson.databind.ObjectMapper;

/**
 * Writes every prediction down, then fills in what actually happened. Rows are never
 * changed or deleted (the database refuses), apart from their outcome being filled in
 * once.
 *
 * <p>
 * Inputs and outputs hold ids and numbers only, never names or contact details.
 */
@Service
public class PredictionLog {

	private static final Logger log = LoggerFactory.getLogger(PredictionLog.class);

	/** Beds in use are counted from this hour on the night being guessed. */
	static final int BED_COUNT_HOUR = 20;

	private final JdbcTemplate jdbc;

	private final ForecastService forecasts;

	private final ObjectMapper json;

	private final Clock clock;

	private final boolean scheduled;

	private final MlClient ml;

	public PredictionLog(JdbcTemplate jdbc, ForecastService forecasts, ObjectMapper json, Clock clock,
			@Value("${models.log.scheduled:true}") boolean scheduled, MlClient ml) {
		this.ml = ml;
		this.jdbc = jdbc;
		this.forecasts = forecasts;
		this.json = json;
		this.clock = clock;
		this.scheduled = scheduled;
	}

	/**
	 * Every hour: take today's snapshot (once a day per subject) and fill in outcomes.
	 */
	@Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT2M")
	public void hourly() {
		if (!scheduled) {
			return;
		}
		try {
			run();
		}
		catch (RuntimeException e) {
			log.warn("Prediction log run failed: {}", e.getMessage());
		}
	}

	public record Run(int logged, int outcomes) {
	}

	@Transactional
	public Run run() {
		int logged = snapshot();
		int outcomes = outcomes();
		return new Run(logged, outcomes);
	}

	// ---- Logging
	// ------------------------------------------------------------------------------

	/** One NEWS2 score, logged when the reading is saved. */
	public void news2(VitalSigns s, News2.Result r) {
		if (r.score() == null) {
			return;
		}
		Map<String, Object> in = new LinkedHashMap<>();
		in.put("visitId", s.getVisitId());
		in.put("respRate", s.getRespRate());
		in.put("spo2", s.getSpo2());
		in.put("onOxygen", s.getOnOxygen());
		in.put("systolic", s.getSystolic());
		in.put("pulse", s.getPulse());
		in.put("consciousness", s.getConsciousness());
		in.put("temperature", s.getTemperature());
		Map<String, Object> out = new LinkedHashMap<>();
		out.put("band", r.band());
		out.put("complete", r.complete());
		out.put("red", r.red());
		insert(ModelCards.NEWS2, "VITALS", s.getId(), null, r.score(), in, out);
	}

	/** Today's forecasts, once a day per subject. Returns how many rows were new. */
	int snapshot() {
		int n = 0;
		ForecastViews.Missed missed = forecasts.missed();
		for (ForecastViews.Booking b : missed.bookings()) {
			Map<String, Object> in = new LinkedHashMap<>();
			in.put("missedBefore", b.missedBefore());
			in.put("keptBefore", b.keptBefore());
			in.put("usualRate", missed.usualRate());
			in.put("daysAhead", java.time.temporal.ChronoUnit.DAYS.between(today(), b.date()));
			n += insert(ModelCards.MISSED, "APPOINTMENT", b.appointmentId(), b.date(), b.chance(), in,
					Map.of("remind", b.remind()));
		}
		for (ForecastViews.WardOutlook w : forecasts.beds().wards()) {
			for (ForecastViews.BedDay d : w.days()) {
				Map<String, Object> in = new LinkedHashMap<>();
				in.put("beds", w.beds());
				in.put("inUseNow", w.inUse());
				in.put("waiting", w.waiting());
				in.put("fromDoctor", w.fromDoctor());
				in.put("fromHistory", w.fromHistory());
				in.put("unknown", w.unknown());
				in.put("usualStayDays", w.usualStayDays());
				n += insert(ModelCards.BEDS, "WARD_NIGHT", w.wardId(), d.date(), d.inUse(), in,
						Map.of("free", d.free()));
			}
		}
		for (ForecastViews.StockLine l : forecasts.stock().medicines()) {
			if (l.perDay() == null || l.perDay() <= 0) {
				continue;
			}
			Map<String, Object> in = new LinkedHashMap<>();
			in.put("inStock", l.inStock());
			in.put("usedLast28Days", l.usedLast28Days());
			in.put("perDay", l.perDay());
			Map<String, Object> out = new LinkedHashMap<>();
			out.put("daysLeft", l.daysLeft());
			out.put("status", l.status());
			n += insert(ModelCards.STOCK, "MEDICINE", l.medicineId(), today().plusDays(7), l.perDay() * 7, in, out);
		}
		return n + shadowMissed() + shadowDeterioration();
	}

	/**
	 * Asks the trained model about the same upcoming bookings, but only for patients who
	 * said yes to model training, and logs its answers as SHADOW: staff never see them.
	 * The model service gets features only; the booking id stays here. If the service is
	 * off or down, nothing happens.
	 */
	int shadowMissed() {
		if (!ml.enabled()) {
			return 0;
		}
		LocalDate today = today();
		List<UUID> ids = new ArrayList<>();
		List<LocalDate> days = new ArrayList<>();
		List<Map<String, Object>> rows = new ArrayList<>();
		jdbc.query("""
				SELECT a.id, a.appointment_date, a.appointment_time, (a.appointment_date - a.created_at::date) AS lead,
				       p.date_of_birth, p.gender, d.specialization,
				       (SELECT count(*) FROM appointment x WHERE x.patient_id = a.patient_id AND x.status = 'MISSED'
				          AND x.appointment_date <= ?) AS missed_before,
				       (SELECT count(*) FROM appointment x WHERE x.patient_id = a.patient_id AND x.status = 'COMPLETED'
				          AND x.appointment_date <= ?) AS kept_before
				FROM appointment a
				JOIN patients p ON p.id = a.patient_id
				JOIN doctor d ON d.id = a.doctors_id
				JOIN LATERAL (SELECT granted FROM patient_consent c
				              WHERE c.patient_id = p.id AND c.kind = 'MODEL_TRAINING'
				              ORDER BY recorded_at DESC LIMIT 1) consent ON consent.granted
				WHERE a.status IN ('PENDING', 'CONFIRMED') AND a.appointment_date > ? AND a.appointment_date <= ?
				ORDER BY a.appointment_date, a.appointment_time
				LIMIT 500
				""", rs -> {
			LocalDate day = rs.getObject("appointment_date", LocalDate.class);
			LocalDate born = rs.getObject("date_of_birth", LocalDate.class);
			Map<String, Object> f = new LinkedHashMap<>();
			f.put("missed_before", rs.getInt("missed_before"));
			f.put("kept_before", rs.getInt("kept_before"));
			f.put("lead_days", rs.getObject("lead") == null ? null : Math.max(0, rs.getInt("lead")));
			f.put("weekday", day.getDayOfWeek().getValue());
			f.put("hour", rs.getTime("appointment_time").toLocalTime().getHour());
			f.put("age_band",
					DeidentifiedCopy.band(born == null ? null : java.time.Period.between(born, today).getYears()));
			f.put("gender", rs.getString("gender"));
			f.put("specialty", rs.getString("specialization"));
			ids.add(UUID.fromString(rs.getString("id")));
			rows.add(f);
			days.add(day);
		}, today, today, today, today.plusDays(7));
		if (rows.isEmpty()) {
			return 0;
		}
		MlClient.Scores s = ml.missed(rows);
		if (s == null) {
			return 0;
		}
		int n = 0;
		for (int i = 0; i < ids.size(); i++) {
			n += insert(ModelCards.MISSED_ML.model(), s.version(), "SHADOW", "APPOINTMENT", ids.get(i), days.get(i),
					s.scores().get(i), rows.get(i), Map.of("data", s.data()));
		}
		return n;
	}

	/**
	 * Asks the trained deterioration model about readings from the last day that it has
	 * not seen, only for patients who said yes to model training, and logs its answers as
	 * SHADOW. It never slows the nurse down: this runs here, not when the reading is
	 * saved.
	 */
	int shadowDeterioration() {
		if (!ml.enabled()) {
			return 0;
		}
		LocalDate today = today();
		List<UUID> ids = new ArrayList<>();
		List<Map<String, Object>> rows = new ArrayList<>();
		jdbc.query("""
				SELECT v.id, v.resp_rate, v.spo2, v.on_oxygen, v.systolic, v.diastolic, v.pulse, v.temperature,
				       v.consciousness, p.date_of_birth, p.gender
				FROM vital_signs v
				JOIN patients p ON p.id = v.patient_id
				JOIN LATERAL (SELECT granted FROM patient_consent c
				              WHERE c.patient_id = p.id AND c.kind = 'MODEL_TRAINING'
				              ORDER BY recorded_at DESC LIMIT 1) consent ON consent.granted
				WHERE v.sent AND v.recorded_at >= ? AND v.visit_id IS NOT NULL -- clinic readings only, not ward obs
				  AND NOT EXISTS (SELECT 1 FROM prediction x WHERE x.model = 'deterioration-ml' AND x.subject_id = v.id)
				ORDER BY v.recorded_at
				LIMIT 500
				""", rs -> {
			LocalDate born = rs.getObject("date_of_birth", LocalDate.class);
			Map<String, Object> f = new LinkedHashMap<>();
			f.put("resp_rate", rs.getObject("resp_rate"));
			f.put("spo2", rs.getObject("spo2"));
			f.put("on_oxygen", rs.getObject("on_oxygen"));
			f.put("systolic", rs.getObject("systolic"));
			f.put("diastolic", rs.getObject("diastolic"));
			f.put("pulse", rs.getObject("pulse"));
			f.put("temperature", rs.getObject("temperature"));
			f.put("consciousness", rs.getString("consciousness"));
			f.put("age_band",
					DeidentifiedCopy.band(born == null ? null : java.time.Period.between(born, today).getYears()));
			f.put("gender", rs.getString("gender"));
			ids.add(UUID.fromString(rs.getString("id")));
			rows.add(f);
		}, OffsetDateTime.now(clock).minusDays(1));
		if (rows.isEmpty()) {
			return 0;
		}
		MlClient.Scores s = ml.deterioration(rows);
		if (s == null) {
			return 0;
		}
		int n = 0;
		for (int i = 0; i < ids.size(); i++) {
			n += insert(ModelCards.DETERIORATION_ML.model(), s.version(), "SHADOW", "VITALS", ids.get(i), null,
					s.scores().get(i), rows.get(i), Map.of("data", s.data()));
		}
		return n;
	}

	private int insert(ModelCards.Card card, String subjectType, UUID subject, LocalDate target, Number score,
			Object inputs, Object output) {
		return insert(card.model(), card.version(), card.mode(), subjectType, subject, target, score, inputs, output);
	}

	private int insert(String model, String version, String mode, String subjectType, UUID subject, LocalDate target,
			Number score, Object inputs, Object output) {
		return jdbc.update("""
				INSERT INTO prediction (model, version, mode, subject_type, subject_id, target_date, made_on, made_at,
				                        score, inputs, output)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?::jsonb)
				ON CONFLICT DO NOTHING
				""", model, version, mode, subjectType, subject, target, today(), OffsetDateTime.now(clock), score,
				json.writeValueAsString(inputs), json.writeValueAsString(output));
	}

	// ---- Outcomes
	// ----------------------------------------------------------------------------

	/**
	 * Fills in what happened wherever it is now known. Returns how many rows were filled.
	 */
	int outcomes() {
		OffsetDateTime now = OffsetDateTime.now(clock);
		LocalDate today = today();
		int n = 0;

		// Missed: the booking ended kept, missed or cancelled.
		n += jdbc.update("""
				UPDATE prediction p
				SET outcome = CASE a.status WHEN 'MISSED' THEN 1 WHEN 'COMPLETED' THEN 0 END,
				    outcome_note = lower(a.status), outcome_at = ?
				FROM appointment a
				WHERE p.model IN ('missed', 'missed-ml') AND p.outcome_at IS NULL AND a.id = p.subject_id
				  AND a.status IN ('MISSED', 'COMPLETED', 'CANCELLED')
				""", now);

		// Beds: counted on the night itself, from 8 pm. A night that has passed uncounted
		// stays unmeasured.
		if (LocalDateTime.now(clock.withZone(ClockConfig.LAGOS)).getHour() >= BED_COUNT_HOUR) {
			n += jdbc.update("""
					UPDATE prediction p
					SET outcome = (SELECT count(*) FROM bed b WHERE b.ward_id = p.subject_id AND b.state = 'OCCUPIED'),
					    outcome_note = 'counted', outcome_at = ?
					WHERE p.model = 'beds' AND p.outcome_at IS NULL AND p.target_date = ?
					""", now, today);
		}
		n += jdbc.update("""
				UPDATE prediction SET outcome_note = 'not counted', outcome_at = ?
				WHERE model = 'beds' AND outcome_at IS NULL AND target_date < ?
				""", now, today);

		// Stock: what was given out in the 7 days after the guess.
		n += jdbc.update("""
				UPDATE prediction p
				SET outcome = COALESCE((SELECT -sum(s.change) FROM stock_movement s
				                        WHERE s.medicine_id = p.subject_id AND s.reason = 'DISPENSED'
				                          AND s.done_at >= (p.made_on::timestamp AT TIME ZONE 'Africa/Lagos')
				                          AND s.done_at < (p.target_date::timestamp AT TIME ZONE 'Africa/Lagos')), 0),
				    outcome_note = 'given out', outcome_at = ?
				WHERE p.model = 'stock' AND p.outcome_at IS NULL AND p.target_date <= ?
				""", now, today);

		// NEWS2: admitted to a ward within 2 days of the reading.
		n += jdbc.update("""
				UPDATE prediction p
				SET outcome = CASE WHEN EXISTS (
				        SELECT 1 FROM admission a
				        WHERE a.patient_id = v.patient_id AND a.status <> 'CANCELLED'
				          AND a.requested_at >= v.recorded_at AND a.requested_at < v.recorded_at + interval '2 days')
				    THEN 1 ELSE 0 END,
				    outcome_note = 'after 2 days', outcome_at = ?
				FROM vital_signs v
				WHERE p.model IN ('news2', 'deterioration-ml') AND p.outcome_at IS NULL AND v.id = p.subject_id
				  AND v.recorded_at <= ?
				""", now, now.minusDays(2));
		return n;
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

}
