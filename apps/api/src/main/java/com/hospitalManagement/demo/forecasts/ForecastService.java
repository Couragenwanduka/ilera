package com.hospitalManagement.demo.forecasts;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.forecasts.ForecastViews.BedDay;
import com.hospitalManagement.demo.forecasts.ForecastViews.Booking;
import com.hospitalManagement.demo.forecasts.ForecastViews.StockLine;
import com.hospitalManagement.demo.forecasts.ForecastViews.StockStatus;
import com.hospitalManagement.demo.forecasts.ForecastViews.WardOutlook;

/**
 * Ops forecasts, Phase 2's first version: plain counts from the hospital's own records,
 * no trained model. They help planning, and a wrong guess hurts nobody: nothing here
 * changes a booking, a bed or an order by itself. Phase 3 will compare these with what
 * happened and swap in models where they do better.
 */
@Service
public class ForecastService {

	/** Days of dispensing the stock forecast averages over. */
	static final int STOCK_WINDOW_DAYS = 28;

	/** Fewer days of records than this and the stock forecast makes no guess. */
	static final int MIN_STOCK_HISTORY_DAYS = 7;

	/**
	 * When to say "order now" and "order soon". No supplier lead times are recorded yet,
	 * so these are placeholders for the pharmacy to set.
	 */
	static final int ORDER_NOW_DAYS = 7;

	static final int ORDER_SOON_DAYS = 21;

	/** How far back the bed and missed-appointment forecasts look. */
	static final int HISTORY_DAYS = 180;

	/** Fewer past discharges than this and the ward's usual stay is not used. */
	static final int MIN_DISCHARGES = 5;

	/** Fewer past bookings than this and no chance of missing is worked out. */
	static final int MIN_BOOKINGS = 20;

	/**
	 * How strongly a patient's own record is pulled towards the usual rate (in bookings).
	 */
	static final double PRIOR_WEIGHT = 2.0;

	/** A booking is worth a reminder call from this estimated chance of missing. */
	static final double REMIND_FROM = 0.3;

	private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

	private final JdbcTemplate jdbc;

	private final Clock clock;

	private final com.hospitalManagement.demo.sms.SmsService sms;

	public ForecastService(JdbcTemplate jdbc, Clock clock, com.hospitalManagement.demo.sms.SmsService sms) {
		this.sms = sms;
		this.jdbc = jdbc;
		this.clock = clock;
	}

	// ---- Stock
	// ----------------------------------------------------------------------------

	@Transactional(readOnly = true)
	public ForecastViews.Stock stock() {
		OffsetDateTime now = OffsetDateTime.now(clock);
		OffsetDateTime from = now.minusDays(STOCK_WINDOW_DAYS);
		List<StockLine> lines = jdbc.query("""
				SELECT m.id, m.name, m.strength, m.form, m.in_stock, m.reorder_level,
				       COALESCE(-SUM(s.change) FILTER (WHERE s.reason = 'DISPENSED' AND s.done_at >= ?), 0) AS used,
				       MIN(s.done_at) AS first_record
				FROM medicine m LEFT JOIN stock_movement s ON s.medicine_id = m.id
				GROUP BY m.id
				ORDER BY m.name, m.strength
				""", (rs, i) -> {
			Timestamp first = rs.getTimestamp("first_record");
			double historyDays = first == null ? 0 : Math.min(STOCK_WINDOW_DAYS,
					Duration.between(first.toInstant(), now.toInstant()).toHours() / 24.0);
			return stockLine(UUID.fromString(rs.getString("id")), rs.getString("name"), rs.getString("strength"),
					rs.getString("form"), rs.getInt("in_stock"), rs.getInt("reorder_level"), rs.getInt("used"),
					historyDays, today());
		}, Timestamp.from(from.toInstant()));
		lines = new ArrayList<>(lines);
		lines.sort(Comparator.comparing((StockLine l) -> l.status().ordinal())
			.thenComparing(l -> l.daysLeft() == null ? Integer.MAX_VALUE : l.daysLeft()));
		return new ForecastViews.Stock(lines, "Average given out per day over the last " + STOCK_WINDOW_DAYS
				+ " days (or since records began, if sooner), divided into what is on the shelf. Order now: "
				+ ORDER_NOW_DAYS + " days or less, or below the reorder line. Order soon: " + ORDER_SOON_DAYS
				+ " days or less. These day limits are placeholders until supplier delivery times are recorded.");
	}

	/** One medicine's forecast. Package-private for the tests. */
	static StockLine stockLine(UUID id, String name, String strength, String form, int inStock, int reorderLevel,
			int used, double historyDays, LocalDate today) {
		boolean low = inStock < reorderLevel;
		if (historyDays < MIN_STOCK_HISTORY_DAYS) {
			return new StockLine(id, name, strength, form, inStock, reorderLevel, used, null, null, null,
					low ? StockStatus.ORDER_NOW : StockStatus.NOT_ENOUGH_HISTORY);
		}
		if (used <= 0) {
			return new StockLine(id, name, strength, form, inStock, reorderLevel, 0, 0.0, null, null,
					low ? StockStatus.ORDER_NOW : StockStatus.NO_RECENT_USE);
		}
		double perDay = used / historyDays;
		int daysLeft = (int) Math.floor(inStock / perDay);
		StockStatus status = low || daysLeft <= ORDER_NOW_DAYS ? StockStatus.ORDER_NOW
				: daysLeft <= ORDER_SOON_DAYS ? StockStatus.ORDER_SOON : StockStatus.OK;
		return new StockLine(id, name, strength, form, inStock, reorderLevel, used, Math.round(perDay * 10) / 10.0,
				daysLeft, today.plusDays(daysLeft), status);
	}

	// ---- Beds
	// -----------------------------------------------------------------------------

	record StayRow(UUID wardId, LocalDate admitted, LocalDate expected) {
	}

	@Transactional(readOnly = true)
	public ForecastViews.Beds beds() {
		LocalDate today = today();
		OffsetDateTime since = OffsetDateTime.now(clock).minusDays(HISTORY_DAYS);

		// Usual length of stay: the median of past stays, per ward and overall.
		Map<UUID, List<Double>> pastByWard = new HashMap<>();
		List<Double> pastAll = new ArrayList<>();
		jdbc.query("""
				SELECT ward_id, EXTRACT(EPOCH FROM (discharged_at - admitted_at)) / 86400.0 AS days
				FROM admission
				WHERE status = 'DISCHARGED' AND admitted_at IS NOT NULL AND discharged_at >= ?
				""", rs -> {
			double d = rs.getDouble("days");
			pastByWard.computeIfAbsent(UUID.fromString(rs.getString("ward_id")), k -> new ArrayList<>()).add(d);
			pastAll.add(d);
		}, Timestamp.from(since.toInstant()));
		Double usualAll = pastAll.size() >= MIN_DISCHARGES ? median(pastAll) : null;

		List<StayRow> stays = jdbc.query("""
				SELECT ward_id, admitted_at, expected_discharge FROM admission WHERE status = 'ADMITTED'
				""", (rs, i) -> new StayRow(UUID.fromString(rs.getString("ward_id")),
				rs.getObject("admitted_at", OffsetDateTime.class).atZoneSameInstant(ClockConfig.LAGOS).toLocalDate(),
				rs.getObject("expected_discharge", LocalDate.class)));
		// Waiting for a bed: counted as given one today, so their stay starts today.
		List<StayRow> waiting = jdbc.query(
				"SELECT ward_id, expected_discharge FROM admission WHERE status = 'REQUESTED'",
				(rs, i) -> new StayRow(UUID.fromString(rs.getString("ward_id")), today,
						rs.getObject("expected_discharge", LocalDate.class)));

		List<WardOutlook> out = jdbc.query("""
				SELECT w.id, w.name, count(b.id) FILTER (WHERE b.state <> 'CLOSED') AS beds
				FROM ward w LEFT JOIN bed b ON b.ward_id = w.id
				GROUP BY w.id ORDER BY w.position
				""", (rs, i) -> {
			UUID wardId = UUID.fromString(rs.getString("id"));
			List<Double> past = pastByWard.getOrDefault(wardId, List.of());
			Double usual = past.size() >= MIN_DISCHARGES ? Double.valueOf(median(past)) : usualAll;
			List<StayRow> here = stays.stream().filter(s -> s.wardId().equals(wardId)).toList();
			List<StayRow> queued = waiting.stream().filter(s -> s.wardId().equals(wardId)).toList();
			return outlook(wardId, rs.getString("name"), rs.getInt("beds"), here, queued, usual, today);
		});
		return new ForecastViews.Beds(out, "Each patient on a ward goes home on the day the doctor gave at admission."
				+ " With no day given, they stay the ward's usual time (the middle of past stays over the last "
				+ HISTORY_DAYS + " days, once there are " + MIN_DISCHARGES
				+ "), or else are counted as staying all week. Patients waiting for a bed are counted as given one today."
				+ " Each day is that night's count: someone going home that day no longer needs the bed."
				+ " New admissions are not guessed yet.");
	}

	/**
	 * One ward's next seven nights. stays: on the ward now; waiting: asked for a bed,
	 * counted as given one today. Package-private for the tests.
	 */
	static WardOutlook outlook(UUID wardId, String name, int beds, List<StayRow> stays, List<StayRow> waiting,
			Double usual, LocalDate today) {
		int fromDoctor = 0;
		int fromHistory = 0;
		int unknown = 0;
		List<LocalDate> home = new ArrayList<>();
		List<StayRow> all = new ArrayList<>(stays);
		all.addAll(waiting);
		for (StayRow s : all) {
			LocalDate day;
			if (s.expected() != null) {
				day = s.expected();
				fromDoctor++;
			}
			else if (usual != null) {
				day = s.admitted().plusDays(Math.round(usual));
				fromHistory++;
			}
			else {
				day = null;
				unknown++;
			}
			// Past the expected day but still here: could go any day, so from today.
			home.add(day == null ? null : day.isBefore(today) ? today : day);
		}
		List<BedDay> days = new ArrayList<>();
		for (int d = 0; d < 7; d++) {
			LocalDate date = today.plusDays(d);
			// A patient going home on a day no longer needs the bed that night.
			int inUse = (int) home.stream().filter(h -> h == null || h.isAfter(date)).count();
			days.add(new BedDay(date, inUse, beds - inUse));
		}
		return new WardOutlook(wardId, name, beds, stays.size(), waiting.size(), days, fromDoctor, fromHistory, unknown,
				usual == null ? null : Math.round(usual * 10) / 10.0);
	}

	// ---- Missed appointments
	// -------------------------------------------------------------

	/** Bookings from tomorrow for a week, most likely to be missed first. */
	@Transactional(readOnly = true)
	public ForecastViews.Booking textReminder(UUID appointmentId) {
		Booking b = missed().bookings()
			.stream()
			.filter(x -> x.appointmentId().equals(appointmentId))
			.findFirst()
			.orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.NOT_FOUND, "That visit is not in the coming week."));
		if (!b.textOk()) {
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.CONFLICT,
					"This patient has not said yes to text reminders. Call them instead.");
		}
		if (b.text() != null) {
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.CONFLICT, "A text reminder was already tried for this visit.");
		}
		String body = "Ìlera: a reminder of your visit on "
				+ b.date().format(java.time.format.DateTimeFormatter.ofPattern("EEE d MMM", java.util.Locale.UK))
				+ " at " + b.time() + ". To change it, open the Ìlera app.";
		sms.send(com.hospitalManagement.demo.sms.SmsService.Kind.VISIT_REMINDER, appointmentId,
				com.hospitalManagement.demo.sms.SmsService.Who.PATIENT, b.patientId(), body);
		return missed().bookings().stream().filter(x -> x.appointmentId().equals(appointmentId)).findFirst().orElse(b);
	}

	public ForecastViews.Missed missed() {
		LocalDate today = today();
		int[] history = new int[2];
		jdbc.query("""
				SELECT count(*) FILTER (WHERE status = 'MISSED') AS missed, count(*) AS total
				FROM appointment
				WHERE status IN ('MISSED', 'COMPLETED') AND appointment_date >= ? AND appointment_date <= ?
				""", rs -> {
			history[0] = rs.getInt("missed");
			history[1] = rs.getInt("total");
		}, today.minusDays(HISTORY_DAYS), today);
		Double usual = history[1] >= MIN_BOOKINGS ? (double) history[0] / history[1] : null;

		List<Booking> list = jdbc.query(
				"""
						SELECT a.id, a.appointment_date, a.appointment_time, p.id AS patient_id,
						       p.first_name || ' ' || p.last_name AS patient, p.hospital_number, d.last_name AS doctor,
						       (SELECT count(*) FROM appointment x WHERE x.patient_id = p.id AND x.status = 'MISSED'
						            AND x.appointment_date <= ?) AS missed_before,
						       (SELECT count(*) FROM appointment x WHERE x.patient_id = p.id AND x.status = 'COMPLETED'
						            AND x.appointment_date <= ?) AS kept_before,
						       coalesce((SELECT c.granted FROM patient_consent c WHERE c.patient_id = p.id AND c.kind = 'REMINDERS'
						            ORDER BY c.recorded_at DESC LIMIT 1), false) AS text_ok,
						       (SELECT m.status FROM sms_message m WHERE m.kind = 'VISIT_REMINDER' AND m.reference = a.id) AS text
						FROM appointment a
						JOIN patients p ON p.id = a.patient_id
						JOIN doctor d ON d.id = a.doctors_id
						WHERE a.status IN ('PENDING', 'CONFIRMED') AND a.appointment_date > ? AND a.appointment_date <= ?
						ORDER BY a.appointment_date, a.appointment_time
						""",
				(rs, i) -> {
					int missedBefore = rs.getInt("missed_before");
					int keptBefore = rs.getInt("kept_before");
					Double chance = chance(missedBefore, keptBefore, usual);
					return new Booking(UUID.fromString(rs.getString("id")),
							rs.getObject("appointment_date", LocalDate.class),
							rs.getObject("appointment_time", LocalTime.class).format(HH_MM),
							UUID.fromString(rs.getString("patient_id")), rs.getString("patient"),
							rs.getString("hospital_number"), "Dr " + rs.getString("doctor"), missedBefore, keptBefore,
							chance, remind(missedBefore, chance), rs.getBoolean("text_ok"), rs.getString("text"));
				}, today, today, today, today.plusDays(7));
		list = new ArrayList<>(list);
		list.sort(Comparator.comparing((Booking b) -> !b.remind())
			.thenComparing(b -> b.chance() == null ? 0 : -b.chance())
			.thenComparing(Booking::date)
			.thenComparing(Booking::time));
		return new ForecastViews.Missed(list, usual == null ? null : Math.round(usual * 1000) / 1000.0, history[1],
				"The patient's own missed and kept bookings, pulled towards the usual rate for everyone over the last "
						+ HISTORY_DAYS + " days (as if they had " + (int) PRIOR_WEIGHT
						+ " more bookings at that rate). With fewer than " + MIN_BOOKINGS
						+ " past bookings there is no usual rate, so only patients who missed before are flagged."
						+ " A guess to plan reminder calls, never a reason to treat anyone differently.");
	}

	/** Package-private for the tests. */
	static Double chance(int missedBefore, int keptBefore, Double usual) {
		if (usual == null) {
			return null;
		}
		double c = (missedBefore + PRIOR_WEIGHT * usual) / (missedBefore + keptBefore + PRIOR_WEIGHT);
		return Math.round(c * 100) / 100.0;
	}

	static boolean remind(int missedBefore, Double chance) {
		return chance == null ? missedBefore > 0 : chance >= REMIND_FROM;
	}

	// ---- Helpers
	// --------------------------------------------------------------------------

	static double median(List<Double> values) {
		List<Double> sorted = values.stream().sorted().toList();
		int n = sorted.size();
		return n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2;
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

}
