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

	/** The waiting room checks in every 5 seconds; 30 seconds of silence means the patient left. */
	static final int WAIT_SECONDS = 30;

	private final JdbcTemplate jdbc;

	private final MessageService messages;

	private final People people;

	private final CallPass passes;

	private final Clock clock;

	public CallService(JdbcTemplate jdbc, MessageService messages, People people, CallPass passes, Clock clock) {
		this.jdbc = jdbc;
		this.messages = messages;
		this.people = people;
		this.passes = passes;
		this.clock = clock;
	}

	private record Row(UUID id, UUID conversationId, UUID appointmentId, boolean video, UUID startedBy, String status,
			OffsetDateTime createdAt, OffsetDateTime answeredAt, OffsetDateTime endedAt) {
	}

	private static final String COLUMNS = "id, conversation_id, appointment_id, video, started_by, status, created_at, answered_at, ended_at";

	private static Row row(ResultSet rs, int i) throws SQLException {
		return new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getBoolean(4),
				rs.getObject(5, UUID.class), rs.getString(6), rs.getObject(7, OffsetDateTime.class),
				rs.getObject(8, OffsetDateTime.class), rs.getObject(9, OffsetDateTime.class));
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
			// Someone is already calling in this conversation: join that call instead of ringing twice.
			return view(open, meId);
		}
		try {
			UUID id = jdbc.queryForObject("""
					INSERT INTO call (conversation_id, video, started_by, status, created_at) VALUES (?, ?, ?, 'RINGING', ?) RETURNING id
					""", UUID.class, s.conversationId(), s.video(), meId, now());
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
		return jdbc.query("""
				SELECT c.id, c.conversation_id, c.appointment_id, c.video, c.started_by, c.status, c.created_at, c.answered_at, c.ended_at
				FROM call c JOIN conversation_member m ON m.conversation_id = c.conversation_id AND m.user_id = ?
				WHERE c.status = 'RINGING' AND c.started_by <> ? ORDER BY c.created_at
				""", CallService::row, meId, meId).stream().map((r) -> view(r, meId)).toList();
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

	/** Hanging up. A ring nobody answered is missed; one the other person turned down is declined. */
	@Transactional
	public CallViews.Call end(UUID id, UUID meId) {
		Row r = locked(id);
		requireMember(r, meId);
		String to = switch (r.status()) {
			case "LIVE" -> "ENDED";
			case "RINGING" -> r.startedBy().equals(meId) ? "MISSED" : "DECLINED";
			default -> null;
		};
		if (to != null) {
			jdbc.update("UPDATE call SET status = ?, ended_at = ?, ended_by = ? WHERE id = ?", to, now(), meId, id);
		}
		return view(load(id), meId);
	}

	/** A pass to join the call's media. Only for someone in the call, and only while it is open. */
	public CallPass.Issued pass(UUID id, UUID meId) {
		Row r = load(id);
		requireMember(r, meId);
		boolean ok = "LIVE".equals(r.status()) || ("RINGING".equals(r.status()) && r.startedBy().equals(meId) && !rangOut(r));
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
			return new CallViews.OnlineVisit(appt, rs.getObject(2, LocalTime.class), contact(p), rs.getString(4), rs.getString(5),
					rs.getBoolean(6), open == null ? null : view(open, doctorId));
		}, now().minusSeconds(WAIT_SECONDS), doctorId, today());
	}

	/** The patient's waiting room checks in. Returns the call once the doctor lets them in. */
	@Transactional
	public CallViews.Waiting waiting(UUID appointmentId, UUID patientId) {
		var a = appointment(appointmentId);
		if (!patientId.equals(a.patientId())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this visit.");
		}
		if (!today().equals(a.date()) || !List.of("PENDING", "CONFIRMED").contains(a.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The waiting room opens on the day of the visit.");
		}
		jdbc.update("""
				INSERT INTO online_wait (appointment_id, last_seen) VALUES (?, ?)
				ON CONFLICT (appointment_id) DO UPDATE SET last_seen = excluded.last_seen
				""", appointmentId, now());
		Row open = openFor("appointment_id", appointmentId);
		People.Person d = people.find(a.doctorId());
		return new CallViews.Waiting(appointmentId, d == null ? null : d.name(), a.time(), open == null ? null : view(open, patientId));
	}

	@Transactional
	public CallViews.Call letIn(UUID appointmentId, UUID doctorId, boolean video) {
		var a = appointment(appointmentId);
		if (!doctorId.equals(a.doctorId())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is another doctor's visit.");
		}
		if (!today().equals(a.date()) || !List.of("PENDING", "CONFIRMED").contains(a.status())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This visit is not today.");
		}
		Row open = openFor("appointment_id", appointmentId);
		if (open != null) {
			return view(open, doctorId);
		}
		OffsetDateTime seen = jdbc.queryForList("SELECT last_seen FROM online_wait WHERE appointment_id = ?", OffsetDateTime.class,
				appointmentId).stream().findFirst().orElse(null);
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
		return jdbc.query("SELECT patient_id, doctors_id, appointment_date, appointment_time, status FROM appointment WHERE id = ?",
				(rs, i) -> new Appt(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, LocalDate.class),
						rs.getObject(4, LocalTime.class), rs.getString(5)), id)
			.stream().findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this visit."));
	}

	private void expireRinging() {
		jdbc.update("UPDATE call SET status = 'MISSED', ended_at = ? WHERE status = 'RINGING' AND created_at < ?",
				now(), now().minusSeconds(RING_SECONDS));
	}

	private boolean rangOut(Row r) {
		return r.createdAt().isBefore(now().minusSeconds(RING_SECONDS));
	}

	private Row openFor(String column, UUID id) {
		return jdbc.query("SELECT " + COLUMNS + " FROM call WHERE " + column + " = ? AND status IN ('RINGING', 'LIVE')",
				CallService::row, id).stream().findFirst().orElse(null);
	}

	private Row load(UUID id) {
		return jdbc.query("SELECT " + COLUMNS + " FROM call WHERE id = ?", CallService::row, id).stream().findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call."));
	}

	private Row locked(UUID id) {
		return jdbc.query("SELECT " + COLUMNS + " FROM call WHERE id = ? FOR UPDATE", CallService::row, id).stream().findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call."));
	}

	private List<UUID> members(Row r) {
		if (r.conversationId() != null) {
			return jdbc.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ?", UUID.class, r.conversationId());
		}
		Appt a = appointment(r.appointmentId());
		return List.of(a.patientId(), a.doctorId());
	}

	private void requireMember(Row r, UUID meId) {
		if (!members(r).contains(meId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this call.");
		}
	}

	private CallViews.Call view(Row r, UUID meId) {
		UUID other = members(r).stream().filter((u) -> !u.equals(meId)).findFirst().orElse(null);
		return new CallViews.Call(r.id(), r.status(), r.video(), r.startedBy().equals(meId), contact(other == null ? null : people.find(other)),
				r.conversationId(), r.appointmentId(), r.createdAt(), r.answeredAt(), r.endedAt());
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
