package com.hospitalManagement.demo.visits;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * The doctor's note for one visit. Only the doctor seeing the patient writes it, and it
 * locks when the visit finishes. The patient reads the plain-words part, never the
 * clinical notes.
 */
@Service
public class VisitNoteService {

	public enum FollowUp {

		NONE, WEEKS_2, WEEKS_4, MONTHS_3

	}

	public record Note(UUID visitId, String notes, String diagnosis, String plainWords, FollowUp followUp,
			String writtenBy, OffsetDateTime savedAt, boolean locked) {
	}

	public record Draft(@Size(max = 20000) String notes, @Size(max = 200) String diagnosis,
			@Size(max = 5000) String plainWords, @NotNull FollowUp followUp) {
	}

	/** What the patient's app shows for a finished visit. */
	/**
	 * What the patient's app shows: the plain words and follow-up, never the doctor's
	 * notes or diagnosis.
	 */
	public record ForPatient(UUID visitId, UUID appointmentId, OffsetDateTime finishedAt, String doctor,
			String department, String plainWords, FollowUp followUp) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public VisitNoteService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public Note get(UUID visitId) {
		String status = status(visitId);
		List<Note> found = jdbc.query("""
				SELECT n.notes, n.diagnosis, n.plain_words, n.follow_up, d.last_name, n.saved_at
				FROM visit_note n JOIN doctor d ON d.id = n.written_by WHERE n.visit_id = ?
				""",
				(rs, i) -> new Note(visitId, rs.getString(1), rs.getString(2), rs.getString(3),
						FollowUp.valueOf(rs.getString(4)), "Dr " + rs.getString(5),
						rs.getObject(6, OffsetDateTime.class), !"WITH_DOCTOR".equals(status)),
				visitId);
		return found.isEmpty() ? null : found.get(0);
	}

	@Transactional
	public Note save(UUID visitId, Draft d, UUID doctorId) {
		List<Object[]> v = jdbc.query("SELECT status, doctor_id FROM visit WHERE id = ? FOR UPDATE",
				(rs, i) -> new Object[] { rs.getString(1), rs.getObject(2, UUID.class) }, visitId);
		if (v.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that visit.");
		}
		if (!"WITH_DOCTOR".equals(v.get(0)[0]) || !doctorId.equals(v.get(0)[1])) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "DONE".equals(v.get(0)[0])
					? "This visit is finished, so its note is locked." : "This patient is not with you.");
		}
		jdbc.update("""
				INSERT INTO visit_note (visit_id, notes, diagnosis, plain_words, follow_up, written_by, saved_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT (visit_id) DO UPDATE SET notes = EXCLUDED.notes, diagnosis = EXCLUDED.diagnosis,
				    plain_words = EXCLUDED.plain_words, follow_up = EXCLUDED.follow_up, saved_at = EXCLUDED.saved_at
				""", visitId, blankToNull(d.notes()), blankToNull(d.diagnosis()), blankToNull(d.plainWords()),
				d.followUp().name(), doctorId, OffsetDateTime.now(clock));
		return get(visitId);
	}

	/** Finished visits that have a plain-words note, newest first. */
	public List<ForPatient> forPatient(UUID patientId) {
		return jdbc.query("""
				SELECT v.id, v.appointment_id, v.finished_at, d.last_name, d.department, n.plain_words, n.follow_up
				FROM visit v JOIN visit_note n ON n.visit_id = v.id JOIN doctor d ON d.id = n.written_by
				WHERE v.patient_id = ? AND v.status = 'DONE' AND n.plain_words IS NOT NULL
				ORDER BY v.finished_at DESC
				""",
				(rs, i) -> new ForPatient(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getObject(3, OffsetDateTime.class), "Dr " + rs.getString(4), rs.getString(5),
						rs.getString(6), FollowUp.valueOf(rs.getString(7))),
				patientId);
	}

	private String status(UUID visitId) {
		List<String> s = jdbc.queryForList("SELECT status FROM visit WHERE id = ?", String.class, visitId);
		if (s.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that visit.");
		}
		return s.get(0);
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
