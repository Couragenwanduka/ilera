package com.hospitalManagement.demo.operations;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.config.ClockConfig;

/**
 * The small numbers in the staff side menu: how many things wait on each screen. Keyed by
 * the screen's path in the staff app, so the menu can show them as they are. Only counts,
 * no names.
 */
@Service
public class MenuCountsService {

	/** A batch counts as "running out of date" within this many days. */
	static final int EXPIRY_DAYS = 30;

	/**
	 * A partner's notice stays in the menu count for this long if no one has opened it.
	 */
	static final int NOTICE_HOURS = 3;

	/**
	 * How long the patient's waiting room may go quiet before they no longer count as
	 * waiting.
	 */
	static final int ONLINE_WAIT_SECONDS = 30;

	/**
	 * A ward patient counts for handover when nobody has written them a note in this many
	 * hours.
	 */
	static final int HANDOVER_HOURS = 12;

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public MenuCountsService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public Map<String, Integer> doctor(UUID doctorId) {
		Map<String, Integer> m = new LinkedHashMap<>();
		m.put("/emergency", count("""
				SELECT count(*) FROM emergency_page
				WHERE doctor_id = ? AND answer IS NULL AND passed_to IS NULL AND closed_at IS NULL
				""", doctorId));
		m.put("/online",
				count("""
						SELECT count(*) FROM appointment a JOIN online_wait w ON w.appointment_id = a.id
						WHERE a.doctors_id = ? AND a.appointment_date = ? AND a.status IN ('PENDING', 'CONFIRMED') AND w.last_seen > ?
						""",
						doctorId, today(), now().minusSeconds(ONLINE_WAIT_SECONDS)));
		m.put("/results", count("""
				SELECT count(*) FROM lab_result r JOIN lab_order o ON o.id = r.order_id
				WHERE o.ordered_by = ? AND r.signed_at IS NULL
				""", doctorId));
		// Patients' questions waiting for this surgeon before they sign a consent.
		m.put("/theatre", count("""
				SELECT count(*) FROM consent_question q JOIN surgery s ON s.id = q.surgery_id
				WHERE s.surgeon_id = ? AND s.status = 'BOOKED' AND q.answer IS NULL
				""", doctorId));
		return m;
	}

	public Map<String, Integer> nurse() {
		LocalDate today = today();
		OffsetDateTime dayStart = dayStart(today);
		Map<String, Integer> m = new LinkedHashMap<>();
		m.put("/nurse/emergency", count("SELECT count(*) FROM er_case WHERE status = 'OPEN'"));
		m.put("/nurse/ambulance", count("SELECT count(*) FROM ambulance_job WHERE status = 'NEW'"));
		m.put("/nurse/check-in", count("""
				SELECT count(*) FROM appointment a
				WHERE a.appointment_date = ? AND a.status IN ('PENDING', 'CONFIRMED')
				    AND NOT EXISTS (SELECT 1 FROM visit v WHERE v.appointment_id = a.id)
				""", today));
		m.put("/nurse/vitals", count("""
				SELECT count(*) FROM visit WHERE status = 'WAITING' AND arrived_at >= ? AND arrived_at < ?
				""", dayStart, dayStart.plusDays(1)));
		m.put("/nurse/theatre-prep", count("""
				SELECT count(*) FROM surgery WHERE status = 'BOOKED' AND starts_at >= ? AND starts_at < ?
				""", dayStart, dayStart.plusDays(1)));
		// Ward doses whose time today has come, with nothing recorded yet. A time before
		// the order was made is not owed.
		m.put("/nurse/medicines",
				count("""
						SELECT count(*) FROM ward_med_order o
						JOIN admission a ON a.id = o.admission_id
						CROSS JOIN LATERAL (SELECT (?::date + t::time) AT TIME ZONE 'Africa/Lagos' AS due_at FROM unnest(o.times) t) d
						WHERE a.status = 'ADMITTED' AND o.stopped_at IS NULL AND d.due_at <= ? AND d.due_at >= o.ordered_at
						    AND NOT EXISTS (SELECT 1 FROM ward_dose w WHERE w.order_id = o.id AND w.due_at = d.due_at)
						""",
						today, now()));
		// Ward patients whose next obs, at the frequency their doctor or nurse chose, are
		// past due.
		m.put("/nurse/obs",
				count("""
						SELECT count(*) FROM admission a
						WHERE a.status = 'ADMITTED' AND a.obs_every_hours IS NOT NULL
						    AND coalesce((SELECT max(v.recorded_at) FROM vital_signs v WHERE v.admission_id = a.id), a.admitted_at)
						        + a.obs_every_hours * interval '1 hour' < ?
						""",
						now()));
		m.put("/nurse/handover", count("""
				SELECT count(*) FROM admission a
				WHERE a.status = 'ADMITTED'
				    AND NOT EXISTS (SELECT 1 FROM handover_note h WHERE h.admission_id = a.id AND h.written_at > ?)
				""", now().minusHours(HANDOVER_HOURS)));
		return m;
	}

	public Map<String, Integer> pharmacist() {
		LocalDate today = today();
		Map<String, Integer> m = new LinkedHashMap<>();
		m.put("/pharmacy", count("SELECT count(*) FROM prescription WHERE status IN ('NEW', 'PREPARING')"));
		m.put("/pharmacy/safety", count("SELECT count(*) FROM prescription_hold WHERE held_at >= ?", dayStart(today)));
		m.put("/pharmacy/collect", count("SELECT count(*) FROM prescription WHERE status = 'READY'"));
		m.put("/pharmacy/stock", count("SELECT count(*) FROM medicine WHERE in_stock <= reorder_level"));
		m.put("/pharmacy/expiry", count("""
				SELECT count(*) FROM medicine_batch WHERE left_now > 0 AND expires_on <= ?
				""", today.plusDays(EXPIRY_DAYS)));
		return m;
	}

	public Map<String, Integer> admin() {
		LocalDate today = today();
		Map<String, Integer> m = new LinkedHashMap<>();
		m.put("/admin/staff", count("""
				SELECT (SELECT count(*) FROM doctor d WHERE NOT EXISTS
				            (SELECT 1 FROM staff_pin p WHERE p.account_role = 'DOCTOR' AND p.account_id = d.id))
				     + (SELECT count(*) FROM staff s WHERE s.active AND NOT EXISTS
				            (SELECT 1 FROM staff_pin p WHERE p.account_role = s.role AND p.account_id = s.id))
				"""));
		m.put("/admin/beds", count("SELECT count(*) FROM bed WHERE state = 'CLEANING'"));
		// Same two checks as the overview's issue list: double bookings and bookings in
		// time off.
		m.put("/admin/visits", count("""
				SELECT (SELECT count(*) FROM (
				            SELECT 1 FROM appointment
				            WHERE appointment_date BETWEEN ? AND ? AND status IN ('PENDING', 'CONFIRMED')
				            GROUP BY appointment_date, appointment_time, doctors_id HAVING count(*) > 1) c)
				     + (SELECT count(DISTINCT o.id) FROM doctor_time_off o
				            JOIN appointment a ON a.doctors_id = o.doctor_id AND a.appointment_date = o.day
				                AND a.appointment_time >= o.starts AND a.appointment_time < o.ends
				                AND a.status IN ('PENDING', 'CONFIRMED')
				            WHERE o.day BETWEEN ? AND ?)
				""", today, today.plusDays(OperationsService.LOOK_AHEAD_DAYS), today,
				today.plusDays(OperationsService.LOOK_AHEAD_DAYS)));
		m.put("/admin/stock", count("SELECT count(*) FROM restock_request WHERE status = 'ASKED'"));
		m.put("/admin/partners", count("""
				SELECT count(*) FROM partner_notice WHERE seen_at IS NULL AND sent_at >= ?
				""", now().minusHours(NOTICE_HOURS)));
		// Vans off the road, and planned trips waiting for the desk to confirm a van.
		m.put("/admin/fleet", count("SELECT (SELECT count(*) FROM ambulance WHERE state = 'OFF_ROAD')"
				+ " + (SELECT count(*) FROM ambulance_trip WHERE status = 'REQUESTED')"));
		// Deaths still to release, or whose morning call to the family is due and not yet
		// made.
		m.put("/admin/beds/release", count("""
				SELECT count(*) FROM death_record d JOIN body_release r ON r.death_id = d.id
				WHERE r.released_at IS NULL OR (d.family_called_at IS NULL AND d.family_call_due_at <= ?)
				""", now()));
		return m;
	}

	public Map<String, Integer> lab() {
		return Map.of("/lab", count("SELECT count(*) FROM lab_order WHERE status IN ('ORDERED', 'COLLECTED')"));
	}

	/** A critical lab value the ordering doctor has not yet said they have seen. */
	public record CriticalResult(UUID resultId, String reference, String patient, String test,
			OffsetDateTime reportedAt) {
	}

	public List<CriticalResult> critical(UUID doctorId) {
		return jdbc.query("""
				SELECT r.id, o.reference, p.first_name || ' ' || coalesce(p.last_name, ''), t.name, r.reported_at
				FROM lab_result r JOIN lab_order o ON o.id = r.order_id JOIN patients p ON p.id = o.patient_id
				JOIN lab_test t ON t.code = o.test_code
				WHERE o.ordered_by = ? AND o.status = 'RESULTED' AND r.critical_seen_at IS NULL
				    AND EXISTS (SELECT 1 FROM lab_result_value v WHERE v.result_id = r.id AND v.flag = 'CRITICAL')
				ORDER BY r.reported_at
				""", (rs, i) -> new CriticalResult(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3).trim(),
				rs.getString(4), rs.getObject(5, OffsetDateTime.class)), doctorId);
	}

	/** For the box at the top of the admin menu. */
	public record Hospital(int departments, int staff) {
	}

	public Hospital hospital() {
		return new Hospital(count("SELECT count(*) FROM department"),
				count("SELECT (SELECT count(*) FROM doctor) + (SELECT count(*) FROM staff WHERE active)"));
	}

	private int count(String sql, Object... args) {
		Integer n = jdbc.queryForObject(sql, Integer.class, args);
		return n == null ? 0 : n;
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock);
	}

	private static OffsetDateTime dayStart(LocalDate day) {
		return day.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
	}

}
