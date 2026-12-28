package com.hospitalManagement.demo.records;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.News2;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VitalSignsRepository;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/**
 * The patient record for clinical staff. Read with plain queries; nothing here changes
 * the record except adding an allergy. Not transactional on purpose: the patient entity
 * is decrypted in memory and must never be flushed back.
 */
@Service
public class RecordService {

	/** How far back "recent medicines" goes. */
	private static final int MEDICINE_DAYS = 180;

	private final JdbcTemplate jdbc;

	private final PatientService patientService;

	private final PatientRepository patients;

	private final PatientSummaries summaries;

	private final VitalSignsRepository vitals;

	private final StaffNames staffNames;

	private final Clock clock;

	public RecordService(JdbcTemplate jdbc, PatientService patientService, PatientRepository patients,
			PatientSummaries summaries, VitalSignsRepository vitals, StaffNames staffNames, Clock clock) {
		this.jdbc = jdbc;
		this.patientService = patientService;
		this.patients = patients;
		this.summaries = summaries;
		this.vitals = vitals;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	public RecordViews.Record record(UUID patientId) {
		Patient p = patients.findById(patientId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		PatientSummary summary = summaries.of(p);
		Patient open = patientService.decrypted(p);
		RecordViews.NextOfKin kin = open.getEmergencyContactName() == null ? null
				: new RecordViews.NextOfKin(open.getEmergencyContactName(), open.getEmergencyContactRelationship(),
						phoneEnd(open.getEmergencyContactPhone()));
		return new RecordViews.Record(summary, open.getDateOfBirth(), open.getCreatedAt(), allergies(patientId),
				readings(patientId, summary.age()), visits(patientId), medicines(patientId), results(patientId),
				stays(patientId), kin, callNotes(patientId));
	}

	/** Notes from calls, newest first, with the other people who were in the call. */
	private List<RecordViews.CallNote> callNotes(UUID patientId) {
		return jdbc.query("""
				SELECT n.written_at, n.written_by, n.body, c.conversation_id, a.doctors_id, a.patient_id, c.id
				FROM call_note n JOIN call c ON c.id = n.call_id LEFT JOIN appointment a ON a.id = c.appointment_id
				WHERE n.patient_id = ? AND n.to_record ORDER BY n.written_at DESC LIMIT 50
				""", (rs, i) -> {
			UUID by = rs.getObject(2, UUID.class);
			java.util.List<UUID> others = new java.util.ArrayList<>();
			UUID conversation = rs.getObject(4, UUID.class);
			if (conversation != null) {
				others.addAll(jdbc.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ?",
						UUID.class, conversation));
				others.addAll(
						jdbc.queryForList("SELECT user_id FROM call_guest WHERE call_id = ? AND joined_at IS NOT NULL",
								UUID.class, rs.getObject(7, UUID.class)));
			}
			else {
				others.add(rs.getObject(5, UUID.class));
			}
			String with = others.stream()
				.filter(u -> u != null && !u.equals(by))
				.map(staffNames::of)
				.filter(java.util.Objects::nonNull)
				.reduce((a, b) -> a + ", " + b)
				.orElse(rs.getObject(4) == null ? "the patient" : null);
			return new RecordViews.CallNote(rs.getObject(1, java.time.OffsetDateTime.class), staffNames.of(by), with,
					rs.getString(3));
		}, patientId);
	}

	public RecordViews.Allergy addAllergy(UUID patientId, RecordViews.NewAllergy in, UUID by) {
		if (!patients.existsById(patientId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient.");
		}
		String substance = in.substance().trim();
		Integer same = jdbc.queryForObject(
				"SELECT count(*) FROM patient_allergy WHERE patient_id = ? AND lower(substance) = lower(?)",
				Integer.class, patientId, substance);
		if (same != null && same > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This allergy is already on the record.");
		}
		UUID id = UUID.randomUUID();
		OffsetDateTime now = OffsetDateTime.now(clock);
		String reaction = in.reaction() == null || in.reaction().isBlank() ? null : in.reaction().trim();
		jdbc.update(
				"INSERT INTO patient_allergy (id, patient_id, substance, reaction, recorded_by, recorded_at) VALUES (?, ?, ?, ?, ?, ?)",
				id, patientId, substance, reaction, by, now);
		return new RecordViews.Allergy(id, substance, reaction, now, staffNames.of(by));
	}

	/**
	 * The doctor's own patients: anyone they saw or have booked in the last 90 days or
	 * the next 60, and anyone on a ward under them. Optional search by name or hospital
	 * number.
	 */
	public List<RecordViews.MyPatient> mine(UUID doctorId, String q) {
		LocalDate today = LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		String term = q == null || q.isBlank() ? null
				: "%" + q.trim().toLowerCase().replace("%", "").replace("_", "") + "%";
		Map<UUID, Object[]> rows = new LinkedHashMap<>();
		jdbc.query(
				"""
						WITH mine AS (
						    SELECT patient_id FROM visit WHERE doctor_id = ? AND arrived_at >= ?
						    UNION SELECT patient_id FROM appointment WHERE doctors_id = ? AND appointment_date BETWEEN ? AND ?
						        AND status <> 'CANCELLED'
						    UNION SELECT patient_id FROM admission WHERE requested_by = ? AND status IN ('REQUESTED', 'ADMITTED')
						)
						SELECT p.id,
						    (SELECT max(v.finished_at) FROM visit v WHERE v.patient_id = p.id AND v.doctor_id = ?) AS last_seen,
						    (SELECT a.appointment_date FROM appointment a WHERE a.patient_id = p.id AND a.doctors_id = ?
						        AND a.appointment_date >= ? AND a.status IN ('PENDING', 'CONFIRMED')
						        ORDER BY a.appointment_date, a.appointment_time LIMIT 1) AS next_date,
						    (SELECT a.appointment_time FROM appointment a WHERE a.patient_id = p.id AND a.doctors_id = ?
						        AND a.appointment_date >= ? AND a.status IN ('PENDING', 'CONFIRMED')
						        ORDER BY a.appointment_date, a.appointment_time LIMIT 1) AS next_time,
						    (SELECT w.name FROM admission ad JOIN ward w ON w.id = ad.ward_id
						        WHERE ad.patient_id = p.id AND ad.status = 'ADMITTED' LIMIT 1) AS on_ward
						FROM patients p JOIN mine m ON m.patient_id = p.id
						WHERE ?::text IS NULL OR lower(p.first_name || ' ' || coalesce(p.last_name, '')) LIKE ?
						    OR lower(p.hospital_number) LIKE ?
						ORDER BY p.first_name, p.last_name
						LIMIT 200
						""",
				rs -> {
					rows.put(rs.getObject(1, UUID.class), new Object[] { rs.getObject(2, OffsetDateTime.class),
							rs.getObject(3, LocalDate.class), rs.getObject(4, LocalTime.class), rs.getString(5) });
				}, doctorId, OffsetDateTime.now(clock).minusDays(90), doctorId, today.minusDays(90), today.plusDays(60),
				doctorId, doctorId, doctorId, today, doctorId, today, term, term, term);
		var bySummary = summaries.of(patients.findAllById(rows.keySet()));
		List<RecordViews.MyPatient> out = new ArrayList<>();
		rows.forEach((id, r) -> out.add(new RecordViews.MyPatient(bySummary.get(id), (OffsetDateTime) r[0],
				(LocalDate) r[1], (LocalTime) r[2], (String) r[3])));
		return out;
	}

	// ---- Parts of the record
	// ---------------------------------------------------------------

	private List<RecordViews.Allergy> allergies(UUID patientId) {
		return jdbc.query(
				"SELECT id, substance, reaction, recorded_at, recorded_by FROM patient_allergy WHERE patient_id = ? ORDER BY recorded_at",
				(rs, i) -> new RecordViews.Allergy(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						rs.getObject(4, OffsetDateTime.class), staffNames.of(rs.getObject(5, UUID.class))),
				patientId);
	}

	private List<RecordViews.Vitals> readings(UUID patientId, Integer age) {
		return vitals.findFirst6ByPatientIdAndSentTrueOrderByRecordedAtDesc(patientId)
			.stream()
			.map(v -> new RecordViews.Vitals(v.getRecordedAt(), v.getSystolic(), v.getDiastolic(), v.getPulse(),
					v.getTemperature(), v.getSpo2(), v.getRespRate(), v.getWeightKg(), News2.score(v, age).score()))
			.toList();
	}

	private List<RecordViews.VisitLine> visits(UUID patientId) {
		return jdbc.query("""
				SELECT v.id, v.arrived_at, d.last_name, d.department, v.reason, v.status, n.diagnosis, n.notes
				FROM visit v LEFT JOIN doctor d ON d.id = v.doctor_id LEFT JOIN visit_note n ON n.visit_id = v.id
				WHERE v.patient_id = ? ORDER BY v.arrived_at DESC LIMIT 30
				""",
				(rs, i) -> new RecordViews.VisitLine(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class),
						rs.getString(3) == null ? null : "Dr " + rs.getString(3), rs.getString(4), rs.getString(5),
						rs.getString(6), rs.getString(7), rs.getString(8)),
				patientId);
	}

	private List<RecordViews.Medicine> medicines(UUID patientId) {
		return jdbc.query(
				"""
						SELECT m.name, m.strength, m.form, i.directions, i.quantity, p.prescribed_at, d.last_name, p.status, p.reference
						FROM prescription p JOIN prescription_item i ON i.prescription_id = p.id
						JOIN medicine m ON m.id = i.medicine_id JOIN doctor d ON d.id = p.prescribed_by
						WHERE p.patient_id = ? AND p.status <> 'CANCELLED' AND p.prescribed_at >= ?
						ORDER BY p.prescribed_at DESC, i.position
						""",
				(rs, i) -> new RecordViews.Medicine(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
						rs.getInt(5), rs.getObject(6, OffsetDateTime.class), "Dr " + rs.getString(7), rs.getString(8),
						rs.getString(9)),
				patientId, OffsetDateTime.now(clock).minusDays(MEDICINE_DAYS));
	}

	private List<RecordViews.ResultLine> results(UUID patientId) {
		return jdbc.query("""
				SELECT o.id, r.id, o.reference, t.name, o.status, o.ordered_at, r.reported_at, r.signed_at
				FROM lab_order o JOIN lab_test t ON t.code = o.test_code LEFT JOIN lab_result r ON r.order_id = o.id
				WHERE o.patient_id = ? AND o.status <> 'CANCELLED' ORDER BY o.ordered_at DESC LIMIT 30
				""",
				(rs, i) -> new RecordViews.ResultLine(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getString(3), rs.getString(4), rs.getString(5), rs.getObject(6, OffsetDateTime.class),
						rs.getObject(7, OffsetDateTime.class), rs.getObject(8, OffsetDateTime.class)),
				patientId);
	}

	private List<RecordViews.Stay> stays(UUID patientId) {
		return jdbc.query("""
				SELECT a.id, w.name, b.label, a.status, a.reason, a.requested_at, a.admitted_at, a.discharged_at
				FROM admission a JOIN ward w ON w.id = a.ward_id LEFT JOIN bed b ON b.id = a.bed_id
				WHERE a.patient_id = ? AND a.status <> 'CANCELLED' ORDER BY a.requested_at DESC LIMIT 10
				""",
				(rs, i) -> new RecordViews.Stay(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						rs.getString(4), rs.getString(5), rs.getObject(6, OffsetDateTime.class),
						rs.getObject(7, OffsetDateTime.class), rs.getObject(8, OffsetDateTime.class)),
				patientId);
	}

	/** The last two digits only. */
	public static String phoneEnd(String phone) {
		if (phone == null) {
			return null;
		}
		String digits = phone.replaceAll("\\D", "");
		return digits.length() < 2 ? null : digits.substring(digits.length() - 2);
	}

}
