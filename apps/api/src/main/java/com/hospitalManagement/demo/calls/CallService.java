package com.hospitalManagement.demo.calls;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.messages.MessageService;
import com.hospitalManagement.demo.messages.MessageViews.Contact;
import com.hospitalManagement.demo.messages.People;
import com.hospitalManagement.demo.security.Role;

/**
 * Voice and video calls between two staff members, and online visits between a doctor and
 * a patient. A staff call rings until it is answered or 45 seconds pass. An online visit
 * starts only when the doctor lets in a patient who is in the waiting room.
 */
@Service
public class CallService {

	static final int RING_SECONDS = 45;

	/**
	 * The waiting room checks in every 5 seconds; 30 seconds of silence means the patient
	 * left.
	 */
	static final int WAIT_SECONDS = 30;

	private final JdbcTemplate jdbc;

	private final MessageService messages;

	private final People people;

	private final CallPass passes;

	private final Clock clock;

	private final com.hospitalManagement.demo.records.RecordService records;

	private final com.hospitalManagement.demo.staff.StaffNames staffNames;

	public CallService(JdbcTemplate jdbc, MessageService messages, People people, CallPass passes, Clock clock,
			com.hospitalManagement.demo.records.RecordService records,
			com.hospitalManagement.demo.staff.StaffNames staffNames) {
		this.records = records;
		this.staffNames = staffNames;
		this.jdbc = jdbc;
		this.messages = messages;
		this.people = people;
		this.passes = passes;
		this.clock = clock;
	}

	private record Row(UUID id, UUID conversationId, UUID appointmentId, boolean video, UUID startedBy, String status,
			OffsetDateTime createdAt, OffsetDateTime answeredAt, OffsetDateTime endedAt, UUID patientId,
			UUID patientSetBy) {
	}

	private static final String COLUMNS = "id, conversation_id, appointment_id, video, started_by, status, created_at, answered_at, ended_at, patient_id, patient_set_by";

	private static Row row(ResultSet rs, int i) throws SQLException {
		return new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class),
				rs.getBoolean(4), rs.getObject(5, UUID.class), rs.getString(6), rs.getObject(7, OffsetDateTime.class),
				rs.getObject(8, OffsetDateTime.class), rs.getObject(9, OffsetDateTime.class),
				rs.getObject(10, UUID.class), rs.getObject(11, UUID.class));
	}

	// ---- Staff calls ----

	@Transactional
	public CallViews.Call start(UUID meId, CallViews.Start s) {
		if (s.conversationId() == null || !messages.member(s.conversationId(), meId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this conversation.");
		}
		if (!"STAFF".equals(messages.kind(s.conversationId()))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Calls with patients happen as online visits.");
		}
		expireRinging();
		Row open = openFor("conversation_id", s.conversationId());
		if (open != null) {
			// Someone is already calling in this conversation: join that call instead of
			// ringing twice.
			return view(open, meId);
		}
		try {
			UUID id = jdbc.queryForObject(
					"""
							INSERT INTO call (conversation_id, video, started_by, status, created_at) VALUES (?, ?, ?, 'RINGING', ?) RETURNING id
							""",
					UUID.class, s.conversationId(), s.video(), meId, now());
			return view(load(id), meId);
		}
		catch (DuplicateKeyException e) {
			return view(openFor("conversation_id", s.conversationId()), meId);
		}
	}

	/** Calls ringing for this person now. */
	@Transactional
	public List<CallViews.Call> incoming(UUID meId) {
		expireRinging();
		List<CallViews.Call> asked = jdbc.query("SELECT c." + COLUMNS.replace(", ", ", c.") + """
				 FROM call c JOIN call_guest g ON g.call_id = c.id AND g.user_id = ?
				WHERE g.status = 'INVITED' AND c.status = 'LIVE' ORDER BY g.invited_at
				""", CallService::row, meId).stream().map((r) -> view(r, meId)).toList();
		List<CallViews.Call> ringing = jdbc
			.query("""
					SELECT c.id, c.conversation_id, c.appointment_id, c.video, c.started_by, c.status, c.created_at, c.answered_at, c.ended_at,
					    c.patient_id, c.patient_set_by
					FROM call c JOIN conversation_member m ON m.conversation_id = c.conversation_id AND m.user_id = ?
					WHERE c.status = 'RINGING' AND c.started_by <> ? ORDER BY c.created_at
					""",
					CallService::row, meId, meId)
			.stream()
			.map((r) -> view(r, meId))
			.toList();
		List<CallViews.Call> all = new java.util.ArrayList<>(ringing);
		all.addAll(asked);
		return all;
	}

	// ---- More people in a staff call ----

	/** At most this many people in one call, the calls service's own limit. */
	static final int MAX_PEOPLE = 4;

	/**
	 * Someone in a live staff call asks another member of staff in. It rings for them.
	 */
	@Transactional
	public CallViews.Call invite(UUID id, UUID meId, UUID userId) {
		Row r = locked(id);
		requireInCall(r, meId);
		if (r.conversationId() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"An online visit is between the patient and their doctor.");
		}
		if (!"LIVE".equals(r.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The call is not open.");
		}
		People.Person them = people.find(userId);
		if (them == null || !staff(them.role())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Only doctors, nurses, pharmacists, the lab and crews can be added.");
		}
		if (members(r).contains(userId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, them.name() + " is already in this call.");
		}
		if (members(r).size() >= MAX_PEOPLE) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "A call holds at most " + MAX_PEOPLE + " people.");
		}
		jdbc.update(
				"""
						INSERT INTO call_guest (call_id, user_id, invited_by, invited_at, status) VALUES (?, ?, ?, ?, 'INVITED')
						ON CONFLICT (call_id, user_id) DO UPDATE SET invited_by = EXCLUDED.invited_by, invited_at = EXCLUDED.invited_at,
						    status = 'INVITED', joined_at = NULL, left_at = NULL
						""",
				id, userId, meId, now());
		return view(load(id), meId);
	}

	private String guestStatus(UUID callId, UUID userId) {
		return jdbc
			.queryForList("SELECT status FROM call_guest WHERE call_id = ? AND user_id = ?", String.class, callId,
					userId)
			.stream()
			.findFirst()
			.orElse(null);
	}

	@Transactional
	public CallViews.Call get(UUID id, UUID meId) {
		expireRinging();
		Row r = load(id);
		requireMember(r, meId);
		return view(r, meId);
	}

	@Transactional
	public CallViews.Call answer(UUID id, UUID meId) {
		Row r = locked(id);
		requireMember(r, meId);
		String asGuest = guestStatus(id, meId);
		if (asGuest != null) {
			if ("JOINED".equals(asGuest)) {
				return view(r, meId);
			}
			if (!"LIVE".equals(r.status()) || !"INVITED".equals(asGuest)) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "This call has ended.");
			}
			jdbc.update("UPDATE call_guest SET status = 'JOINED', joined_at = ? WHERE call_id = ? AND user_id = ?",
					now(), id, meId);
			return view(load(id), meId);
		}
		if (r.startedBy().equals(meId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "You started this call.");
		}
		if ("LIVE".equals(r.status())) {
			return view(r, meId);
		}
		if (!"RINGING".equals(r.status()) || rangOut(r)) {
			expireRinging();
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This call has ended.");
		}
		jdbc.update("UPDATE call SET status = 'LIVE', answered_at = ? WHERE id = ?", now(), id);
		return view(load(id), meId);
	}

	/**
	 * Hanging up. A ring nobody answered is missed; one the other person turned down is
	 * declined.
	 */
	@Transactional
	public CallViews.Call end(UUID id, UUID meId) {
		Row r = locked(id);
		requireMember(r, meId);
		String asGuest = guestStatus(id, meId);
		if (asGuest != null) {
			// A guest turning it down or leaving does not end the call for the others.
			jdbc.update("UPDATE call_guest SET status = ?, left_at = ? WHERE call_id = ? AND user_id = ?",
					"INVITED".equals(asGuest) ? "DECLINED" : "LEFT", now(), id, meId);
			return view(load(id), meId);
		}
		String to = switch (r.status()) {
			case "LIVE" -> "ENDED";
			case "RINGING" -> r.startedBy().equals(meId) ? "MISSED" : "DECLINED";
			default -> null;
		};
		if (to != null) {
			jdbc.update("UPDATE call SET status = ?, ended_at = ?, ended_by = ? WHERE id = ?", to, now(), meId, id);
			jdbc.update(
					"UPDATE call_guest SET status = CASE WHEN status = 'INVITED' THEN 'MISSED' ELSE 'LEFT' END, left_at = ? "
							+ "WHERE call_id = ? AND status IN ('INVITED', 'JOINED')",
					now(), id);
			// An online visit that was answered and then hung up was kept: its booking is
			// done.
			// If they call again the same day, the doctor can still let them in.
			if ("ENDED".equals(to) && r.appointmentId() != null) {
				jdbc.update(
						"UPDATE appointment SET status = 'COMPLETED' WHERE id = ? AND status IN ('PENDING', 'CONFIRMED')",
						r.appointmentId());
			}
		}
		return view(load(id), meId);
	}

	/**
	 * A pass to join the call's media. Only for someone in the call, and only while it is
	 * open.
	 */
	public CallPass.Issued pass(UUID id, UUID meId) {
		Row r = load(id);
		requireMember(r, meId);
		String asGuest = guestStatus(id, meId);
		boolean ok = asGuest != null ? "LIVE".equals(r.status()) && "JOINED".equals(asGuest) : "LIVE".equals(r.status())
				|| ("RINGING".equals(r.status()) && r.startedBy().equals(meId) && !rangOut(r));
		if (!ok) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This call has ended.");
		}
		People.Person me = people.find(meId);
		return passes.issue(id, meId, me == null ? "Someone" : me.name(), r.video());
	}

	// ---- Online visits ----

	public List<CallViews.OnlineVisit> today(UUID doctorId) {
		expireRinging();
		return jdbc.query("""
				SELECT a.id, a.appointment_time, a.patient_id, a.reason, a.status, w.last_seen > ? AS waiting
				FROM appointment a LEFT JOIN online_wait w ON w.appointment_id = a.id
				WHERE a.doctors_id = ? AND a.appointment_date = ? AND a.status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
				ORDER BY a.appointment_time
				""", (rs, i) -> {
			UUID appt = rs.getObject(1, UUID.class);
			People.Person p = people.find(rs.getObject(3, UUID.class));
			Row open = openFor("appointment_id", appt);
			return new CallViews.OnlineVisit(appt, rs.getObject(2, LocalTime.class), contact(p), rs.getString(4),
					rs.getString(5), rs.getBoolean(6), open == null ? null : view(open, doctorId));
		}, now().minusSeconds(WAIT_SECONDS), doctorId, today());
	}

	/**
	 * The patient's waiting room checks in. Returns the call once the doctor lets them
	 * in.
	 */
	@Transactional
	public CallViews.Waiting waiting(UUID appointmentId, UUID patientId) {
		var a = appointment(appointmentId);
		if (!patientId.equals(a.patientId())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this visit.");
		}
		if (!today().equals(a.date()) || !List.of("PENDING", "CONFIRMED", "COMPLETED").contains(a.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The waiting room opens on the day of the visit.");
		}
		jdbc.update("""
				INSERT INTO online_wait (appointment_id, last_seen) VALUES (?, ?)
				ON CONFLICT (appointment_id) DO UPDATE SET last_seen = excluded.last_seen
				""", appointmentId, now());
		Row open = openFor("appointment_id", appointmentId);
		People.Person d = people.find(a.doctorId());
		return new CallViews.Waiting(appointmentId, d == null ? null : d.name(), a.time(),
				open == null ? null : view(open, patientId));
	}

	@Transactional
	public CallViews.Call letIn(UUID appointmentId, UUID doctorId, boolean video) {
		var a = appointment(appointmentId);
		if (!doctorId.equals(a.doctorId())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is another doctor's visit.");
		}
		// COMPLETED today too: a dropped call can be picked up again.
		if (!today().equals(a.date()) || !List.of("PENDING", "CONFIRMED", "COMPLETED").contains(a.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This visit is not today.");
		}
		Row open = openFor("appointment_id", appointmentId);
		if (open != null) {
			return view(open, doctorId);
		}
		OffsetDateTime seen = jdbc
			.queryForList("SELECT last_seen FROM online_wait WHERE appointment_id = ?", OffsetDateTime.class,
					appointmentId)
			.stream()
			.findFirst()
			.orElse(null);
		if (seen == null || seen.isBefore(now().minusSeconds(WAIT_SECONDS))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The patient is not in the waiting room yet.");
		}
		try {
			OffsetDateTime at = now();
			UUID id = jdbc.queryForObject("""
					INSERT INTO call (appointment_id, video, started_by, status, created_at, answered_at)
					VALUES (?, ?, ?, 'LIVE', ?, ?) RETURNING id
					""", UUID.class, appointmentId, video, doctorId, at, at);
			return view(load(id), doctorId);
		}
		catch (DuplicateKeyException e) {
			return view(openFor("appointment_id", appointmentId), doctorId);
		}
	}

	// ---- Helpers ----

	private record Appt(UUID patientId, UUID doctorId, LocalDate date, LocalTime time, String status) {
	}

	private Appt appointment(UUID id) {
		return jdbc.query(
				"SELECT patient_id, doctors_id, appointment_date, appointment_time, status FROM appointment WHERE id = ?",
				(rs, i) -> new Appt(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getObject(3, LocalDate.class), rs.getObject(4, LocalTime.class), rs.getString(5)),
				id)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this visit."));
	}

	private void expireRinging() {
		jdbc.update("UPDATE call SET status = 'MISSED', ended_at = ? WHERE status = 'RINGING' AND created_at < ?",
				now(), now().minusSeconds(RING_SECONDS));
		jdbc.update("UPDATE call_guest SET status = 'MISSED', left_at = ? WHERE status = 'INVITED' AND invited_at < ?",
				now(), now().minusSeconds(RING_SECONDS));
	}

	private boolean rangOut(Row r) {
		return r.createdAt().isBefore(now().minusSeconds(RING_SECONDS));
	}

	private Row openFor(String column, UUID id) {
		return jdbc
			.query("SELECT " + COLUMNS + " FROM call WHERE " + column + " = ? AND status IN ('RINGING', 'LIVE')",
					CallService::row, id)
			.stream()
			.findFirst()
			.orElse(null);
	}

	private Row load(UUID id) {
		return jdbc.query("SELECT " + COLUMNS + " FROM call WHERE id = ?", CallService::row, id)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call."));
	}

	private Row locked(UUID id) {
		return jdbc.query("SELECT " + COLUMNS + " FROM call WHERE id = ? FOR UPDATE", CallService::row, id)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call."));
	}

	/**
	 * The pair in the conversation (or visit), and guests asked in or in the call now.
	 */
	private List<UUID> members(Row r) {
		if (r.conversationId() != null) {
			List<UUID> all = new java.util.ArrayList<>(
					jdbc.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ?", UUID.class,
							r.conversationId()));
			all.addAll(jdbc.queryForList(
					"SELECT user_id FROM call_guest WHERE call_id = ? AND status IN ('INVITED', 'JOINED')", UUID.class,
					r.id()));
			return all;
		}
		Appt a = appointment(r.appointmentId());
		return List.of(a.patientId(), a.doctorId());
	}

	private void requireMember(Row r, UUID meId) {
		if (!members(r).contains(meId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call.");
		}
	}

	/**
	 * A member who is in the call: a guest who has only been asked in sees no notes or
	 * record yet.
	 */
	private void requireInCall(Row r, UUID meId) {
		requireMember(r, meId);
		String asGuest = guestStatus(r.id(), meId);
		if (asGuest != null && !"JOINED".equals(asGuest)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Join the call first.");
		}
	}

	private CallViews.Call view(Row r, UUID meId) {
		List<CallViews.Guest> guests = new java.util.ArrayList<>();
		UUID invitedBy = null;
		for (Object[] g : jdbc.query(
				"SELECT user_id, status, invited_by FROM call_guest WHERE call_id = ? ORDER BY invited_at",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class) },
				r.id())) {
			People.Person p = people.find((UUID) g[0]);
			guests.add(new CallViews.Guest((UUID) g[0], p == null ? "Someone" : p.name(),
					p == null ? null : p.role().name(), (String) g[1]));
			if (meId.equals(g[0])) {
				invitedBy = (UUID) g[2];
			}
		}
		// A guest sees who asked them in; the pair see each other.
		UUID other = invitedBy != null ? invitedBy
				: (r.conversationId() != null
						? jdbc
							.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ?",
									UUID.class, r.conversationId())
							.stream()
							.filter((u) -> !u.equals(meId))
							.findFirst()
							.orElse(null)
						: members(r).stream().filter((u) -> !u.equals(meId)).findFirst().orElse(null));
		return new CallViews.Call(r.id(), r.status(), r.video(), r.startedBy().equals(meId),
				contact(other == null ? null : people.find(other)), r.conversationId(), r.appointmentId(),
				r.createdAt(), r.answeredAt(), r.endedAt(), about(r), guests, invitedBy != null);
	}

	// ---- The patient a call is about, its notes, and what is shared ----

	/** A staff call's patient, or an online visit's own. */
	private UUID patientOf(Row r) {
		return r.appointmentId() != null ? appointment(r.appointmentId()).patientId() : r.patientId();
	}

	private CallViews.About about(Row r) {
		UUID id = patientOf(r);
		if (id == null) {
			return null;
		}
		return jdbc
			.query("SELECT first_name || ' ' || coalesce(last_name, ''), hospital_number FROM patients WHERE id = ?",
					(rs, i) -> new CallViews.About(id, rs.getString(1).trim(), rs.getString(2),
							r.patientSetBy() == null ? null : staffNames.of(r.patientSetBy())),
					id)
			.stream()
			.findFirst()
			.orElse(null);
	}

	/** Someone in a staff call says which patient it is about, or clears it. */
	@Transactional
	public CallViews.Call setAbout(UUID id, UUID meId, UUID patientId) {
		Row r = locked(id);
		requireInCall(r, meId);
		if (r.conversationId() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "An online visit is always about its own patient.");
		}
		if (patientId != null
				&& jdbc.queryForList("SELECT id FROM patients WHERE id = ?", UUID.class, patientId).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient.");
		}
		jdbc.update("UPDATE call_share SET stopped_at = ? WHERE call_id = ? AND stopped_at IS NULL", now(), id);
		jdbc.update("UPDATE call SET patient_id = ?, patient_set_by = ? WHERE id = ?", patientId,
				patientId == null ? null : meId, id);
		return view(load(id), meId);
	}

	/**
	 * Adds a note. One for the record needs the call to be about a patient. Staff only.
	 */
	@Transactional
	public List<CallViews.Note> addNote(UUID id, UUID meId, CallViews.NewNote in) {
		Row r = load(id);
		requireInCall(r, meId);
		UUID patient = patientOf(r);
		if (in.toRecord() && patient == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick the patient this call is about first.");
		}
		jdbc.update(
				"""
						INSERT INTO call_note (id, call_id, patient_id, body, to_record, written_by, written_at) VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				UUID.randomUUID(), id, patient, in.body().trim(), in.toRecord(), meId, now());
		return notes(id, meId);
	}

	public List<CallViews.Note> notes(UUID id, UUID meId) {
		requireInCall(load(id), meId);
		return jdbc.query(
				"SELECT id, body, to_record, written_by, written_at FROM call_note WHERE call_id = ? ORDER BY written_at",
				(rs, i) -> new CallViews.Note(rs.getObject(1, UUID.class), rs.getString(2), rs.getBoolean(3),
						staffNames.of(rs.getObject(4, UUID.class)), meId.equals(rs.getObject(4, UUID.class)),
						rs.getObject(5, OffsetDateTime.class)),
				id);
	}

	/**
	 * Shows one part of the patient's record to the others in a staff call, while the
	 * call is open.
	 */
	@Transactional
	public CallViews.Shared share(UUID id, UUID meId, CallViews.Part part) {
		Row r = locked(id);
		requireInCall(r, meId);
		if (r.conversationId() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Sharing a record is for staff calls.");
		}
		if (!"LIVE".equals(r.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The call is not open.");
		}
		if (r.patientId() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick the patient this call is about first.");
		}
		jdbc.update("UPDATE call_share SET stopped_at = ? WHERE call_id = ? AND stopped_at IS NULL", now(), id);
		jdbc.update(
				"INSERT INTO call_share (id, call_id, patient_id, part, shared_by, shared_at) VALUES (?, ?, ?, ?, ?, ?)",
				UUID.randomUUID(), id, r.patientId(), part.name(), meId, now());
		return shared(id, meId);
	}

	@Transactional
	public void stopSharing(UUID id, UUID meId) {
		requireInCall(load(id), meId);
		jdbc.update("UPDATE call_share SET stopped_at = ? WHERE call_id = ? AND stopped_at IS NULL", now(), id);
	}

	/** What is on show now, or null. Ends with the call. */
	public CallViews.Shared shared(UUID id, UUID meId) {
		Row r = load(id);
		requireInCall(r, meId);
		if (!"LIVE".equals(r.status())) {
			return null;
		}
		List<Object[]> open = jdbc.query(
				"SELECT patient_id, part, shared_by, shared_at FROM call_share WHERE call_id = ? AND stopped_at IS NULL",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class),
						rs.getObject(4, OffsetDateTime.class) },
				id);
		if (open.isEmpty()) {
			return null;
		}
		Object[] o = open.get(0);
		CallViews.Part part = CallViews.Part.valueOf((String) o[1]);
		var rec = records.record((UUID) o[0]);
		String who = rec.patient().name();
		List<String> lines = switch (part) {
			case ALLERGIES -> rec.allergies().isEmpty() ? List.of("No allergies recorded.")
					: rec.allergies()
						.stream()
						.map(a -> a.substance() + (a.reaction() == null ? "" : " · " + a.reaction()))
						.toList();
			case MEDICINES -> rec.medicines().isEmpty() ? List.of("No medicines.") : rec.medicines()
				.stream()
				.limit(10)
				.map(m -> m.name() + " " + m.strength() + " · " + m.directions() + " · " + m.status().toLowerCase())
				.toList();
			case VITALS -> rec.vitals().isEmpty() ? List.of("No readings yet.")
					: rec.vitals().stream().limit(3).map(CallService::vitalsLine).toList();
			case RESULTS -> rec.results().isEmpty() ? List.of("No tests.")
					: rec.results()
						.stream()
						.limit(10)
						.map(t -> t.reference() + " · " + t.test() + " · " + t.status().toLowerCase().replace('_', ' '))
						.toList();
			case STAYS -> rec.stays().isEmpty() ? List.of("No hospital stays.")
					: rec.stays()
						.stream()
						.limit(5)
						.map(st -> st.ward() + (st.bed() == null ? "" : ", " + st.bed()) + " · " + st.reason() + " · "
								+ st.status().toLowerCase().replace('_', ' '))
						.toList();
		};
		String title = switch (part) {
			case ALLERGIES -> "Allergies";
			case MEDICINES -> "Medicines";
			case VITALS -> "Latest readings";
			case RESULTS -> "Tests";
			case STAYS -> "Hospital stays";
		} + " · " + who + (rec.patient().hospitalNumber() == null ? "" : " · " + rec.patient().hospitalNumber());
		UUID by = (UUID) o[2];
		return new CallViews.Shared((UUID) o[0], part, title, lines, staffNames.of(by), meId.equals(by),
				(OffsetDateTime) o[3]);
	}

	private static String vitalsLine(com.hospitalManagement.demo.records.RecordViews.Vitals v) {
		List<String> bits = new java.util.ArrayList<>();
		if (v.systolic() != null)
			bits.add("BP " + v.systolic() + "/" + v.diastolic());
		if (v.pulse() != null)
			bits.add("pulse " + v.pulse());
		if (v.temperature() != null)
			bits.add(v.temperature() + " °C");
		if (v.spo2() != null)
			bits.add("SpO₂ " + v.spo2() + "%");
		if (v.respRate() != null)
			bits.add("breaths " + v.respRate());
		if (v.news2() != null)
			bits.add("NEWS2 " + v.news2());
		return v.at()
			.atZoneSameInstant(ClockConfig.LAGOS)
			.toLocalDateTime()
			.withSecond(0)
			.withNano(0)
			.toString()
			.replace('T', ' ') + " · " + String.join(", ", bits);
	}

	private static Contact contact(People.Person p) {
		return p == null ? null : new Contact(p.id(), p.name(), p.role().name(), p.sub());
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock);
	}

	static boolean staff(Role r) {
		return r != Role.PATIENT && r != Role.ADMIN;
	}

}
