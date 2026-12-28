package com.hospitalManagement.demo.referrals;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.appointment.AppointmentDTO;
import com.hospitalManagement.demo.appointment.AppointmentService;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Referrals from one clinic to another. The sending doctor writes why; a doctor in the
 * receiving clinic says yes or no, books a time with themself, and writes a letter back.
 */
@Service
public class ReferralService {

	public record Referral(UUID id, PatientSummary patient, String fromDoctor, String fromDepartment,
			String toDepartment, String reason, boolean urgent, String status, OffsetDateTime sentAt, String answeredBy,
			OffsetDateTime answeredAt, String declineReason, UUID appointmentId, LocalDate appointmentDate,
			LocalTime appointmentTime, String letter, OffsetDateTime letterAt) {
	}

	public record Board(List<Referral> sent, List<Referral> incoming) {
	}

	public record NewReferral(@NotNull UUID patientId, @NotBlank @Size(max = 255) String department,
			@NotBlank @Size(max = 300) String reason, boolean urgent) {
	}

	public record Decline(@NotBlank @Size(max = 300) String reason) {
	}

	public record Book(@NotNull LocalDate date, @NotNull LocalTime time) {
	}

	public record Letter(@NotBlank @Size(max = 10000) String text) {
	}

	private static final String SELECT = """
			SELECT r.id, r.patient_id, f.last_name, f.department, r.to_department, r.reason, r.urgent, r.status, r.sent_at,
			    a.last_name, r.answered_at, r.decline_reason, r.appointment_id, ap.appointment_date, ap.appointment_time,
			    r.letter, r.letter_at, r.from_doctor, r.answered_by
			FROM referral r JOIN doctor f ON f.id = r.from_doctor LEFT JOIN doctor a ON a.id = r.answered_by
			LEFT JOIN appointment ap ON ap.id = r.appointment_id
			""";

	private final JdbcTemplate jdbc;

	private final PatientRepository patients;

	private final PatientSummaries summaries;

	private final AppointmentService appointments;

	private final Clock clock;

	@jakarta.persistence.PersistenceContext
	private jakarta.persistence.EntityManager entityManager;

	public ReferralService(JdbcTemplate jdbc, PatientRepository patients, PatientSummaries summaries,
			AppointmentService appointments, Clock clock) {
		this.jdbc = jdbc;
		this.patients = patients;
		this.summaries = summaries;
		this.appointments = appointments;
		this.clock = clock;
	}

	/**
	 * What I sent, and what came to my clinic (open ones, plus those seen in the last 30
	 * days).
	 */
	public Board board(UUID doctorId) {
		String dept = departmentOf(doctorId);
		List<Row> sent = jdbc.query(SELECT + " WHERE r.from_doctor = ? ORDER BY r.sent_at DESC LIMIT 100", this::row,
				doctorId);
		List<Row> incoming = jdbc.query(SELECT + """
				 WHERE lower(r.to_department) = lower(?) AND (r.status IN ('SENT', 'ACCEPTED', 'BOOKED')
				    OR (r.status = 'SEEN' AND r.letter_at >= ?))
				ORDER BY r.urgent DESC, r.sent_at
				""", this::row, dept, OffsetDateTime.now(clock).minusDays(30));
		return new Board(views(sent), views(incoming));
	}

	@Transactional
	public Referral send(NewReferral in, UUID doctorId) {
		if (!patients.existsById(in.patientId())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient.");
		}
		List<String> dept = jdbc.queryForList("SELECT name FROM department WHERE lower(name) = lower(?)", String.class,
				in.department().trim());
		if (dept.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"There is no clinic called " + in.department().trim() + ".");
		}
		Integer open = jdbc.queryForObject("""
				SELECT count(*) FROM referral WHERE patient_id = ? AND lower(to_department) = lower(?)
				    AND status IN ('SENT', 'ACCEPTED', 'BOOKED')
				""", Integer.class, in.patientId(), dept.get(0));
		if (open != null && open > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This patient already has an open referral to " + dept.get(0) + ".");
		}
		UUID id = UUID.randomUUID();
		jdbc.update("""
				INSERT INTO referral (id, patient_id, from_doctor, to_department, reason, urgent, status, sent_at)
				VALUES (?, ?, ?, ?, ?, ?, 'SENT', ?)
				""", id, in.patientId(), doctorId, dept.get(0), in.reason().trim(), in.urgent(),
				OffsetDateTime.now(clock));
		return get(id);
	}

	@Transactional
	public Referral accept(UUID id, UUID doctorId) {
		Row r = lockIncoming(id, doctorId, "SENT");
		jdbc.update("UPDATE referral SET status = 'ACCEPTED', answered_by = ?, answered_at = ? WHERE id = ?", doctorId,
				OffsetDateTime.now(clock), r.id);
		return get(id);
	}

	@Transactional
	public Referral decline(UUID id, Decline in, UUID doctorId) {
		Row r = lockIncoming(id, doctorId, "SENT");
		jdbc.update(
				"""
						UPDATE referral SET status = 'DECLINED', answered_by = ?, answered_at = ?, decline_reason = ? WHERE id = ?
						""",
				doctorId, OffsetDateTime.now(clock), in.reason().trim(), r.id);
		return get(id);
	}

	/**
	 * The doctor who accepted books the patient in with themself. Working hours and time
	 * off apply.
	 */
	@Transactional
	public Referral book(UUID id, Book in, UUID doctorId) {
		Row r = lockIncoming(id, doctorId, "ACCEPTED");
		requireAnswerer(r, doctorId);
		AppointmentDTO dto = new AppointmentDTO();
		dto.setDoctorId(doctorId);
		dto.setPatientId(r.patientId);
		dto.setAppointmentDate(in.date());
		dto.setAppointmentTime(in.time());
		dto.setReason("Referral: " + r.reason);
		AppointmentDTO made = appointments.createAppointment(dto);
		entityManager.flush(); // the appointment row must exist before the referral
								// points at it
		jdbc.update("UPDATE referral SET status = 'BOOKED', appointment_id = ? WHERE id = ?", made.getId(), r.id);
		return get(id);
	}

	@Transactional
	public Referral letter(UUID id, Letter in, UUID doctorId) {
		Row r = lockIncoming(id, doctorId, "BOOKED");
		requireAnswerer(r, doctorId);
		jdbc.update("UPDATE referral SET status = 'SEEN', letter = ?, letter_at = ? WHERE id = ?", in.text().trim(),
				OffsetDateTime.now(clock), r.id);
		return get(id);
	}

	/** The sender takes it back before a time is booked. */
	@Transactional
	public Referral cancel(UUID id, UUID doctorId) {
		Row r = lock(id);
		if (!r.fromDoctor.equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the doctor who sent it can take it back.");
		}
		if (!r.status.equals("SENT") && !r.status.equals("ACCEPTED")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"It can only be taken back before a time is booked.");
		}
		jdbc.update("UPDATE referral SET status = 'CANCELLED' WHERE id = ?", r.id);
		return get(id);
	}

	/** For the audit log. */
	public UUID patientOf(UUID id) {
		return lockFree(id).patientId;
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private record Row(UUID id, UUID patientId, String fromName, String fromDept, String toDept, String reason,
			boolean urgent, String status, OffsetDateTime sentAt, String answeredName, OffsetDateTime answeredAt,
			String declineReason, UUID appointmentId, LocalDate apptDate, LocalTime apptTime, String letter,
			OffsetDateTime letterAt, UUID fromDoctor, UUID answeredBy) {
	}

	private Row row(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
		return new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4),
				rs.getString(5), rs.getString(6), rs.getBoolean(7), rs.getString(8),
				rs.getObject(9, OffsetDateTime.class), rs.getString(10), rs.getObject(11, OffsetDateTime.class),
				rs.getString(12), rs.getObject(13, UUID.class), rs.getObject(14, LocalDate.class),
				rs.getObject(15, LocalTime.class), rs.getString(16), rs.getObject(17, OffsetDateTime.class),
				rs.getObject(18, UUID.class), rs.getObject(19, UUID.class));
	}

	private List<Referral> views(List<Row> rows) {
		var byId = summaries.of(patients.findAllById(rows.stream().map(Row::patientId).distinct().toList()));
		return rows.stream().map(r -> view(r, byId.get(r.patientId))).toList();
	}

	private static Referral view(Row r, PatientSummary p) {
		return new Referral(r.id, p, "Dr " + r.fromName, r.fromDept, r.toDept, r.reason, r.urgent, r.status, r.sentAt,
				r.answeredName == null ? null : "Dr " + r.answeredName, r.answeredAt, r.declineReason, r.appointmentId,
				r.apptDate, r.apptTime, r.letter, r.letterAt);
	}

	private Referral get(UUID id) {
		return views(List.of(lockFree(id))).get(0);
	}

	private Row lockFree(UUID id) {
		List<Row> r = jdbc.query(SELECT + " WHERE r.id = ?", this::row, id);
		if (r.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that referral.");
		}
		return r.get(0);
	}

	private Row lock(UUID id) {
		jdbc.queryForList("SELECT id FROM referral WHERE id = ? FOR UPDATE", UUID.class, id);
		return lockFree(id);
	}

	/**
	 * Answered only by a doctor in the receiving clinic, and only from the expected step.
	 */
	private Row lockIncoming(UUID id, UUID doctorId, String expected) {
		Row r = lock(id);
		if (!r.toDept.equalsIgnoreCase(departmentOf(doctorId))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"Only doctors in " + r.toDept + " answer this referral.");
		}
		if (!r.status.equals(expected)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This referral has moved on. Refresh to see where it is.");
		}
		return r;
	}

	private static void requireAnswerer(Row r, UUID doctorId) {
		if (r.answeredBy != null && !r.answeredBy.equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"Dr " + r.answeredName + " accepted this referral.");
		}
	}

	private String departmentOf(UUID doctorId) {
		return jdbc.queryForObject("SELECT department FROM doctor WHERE id = ?", String.class, doctorId);
	}

}
