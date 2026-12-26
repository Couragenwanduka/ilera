package com.hospitalManagement.demo.messages;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.messages.MessageViews.Contact;
import com.hospitalManagement.demo.messages.MessageViews.Item;
import com.hospitalManagement.demo.messages.MessageViews.Last;
import com.hospitalManagement.demo.messages.MessageViews.Summary;
import com.hospitalManagement.demo.security.Role;

/**
 * Two-person conversations. Staff may message any staff member. A patient and a doctor may
 * message each other once the patient has booked with that doctor. Nobody else messages patients.
 */
@Service
public class MessageService {

	private final JdbcTemplate jdbc;

	private final People people;

	private final Clock clock;

	public MessageService(JdbcTemplate jdbc, People people, Clock clock) {
		this.jdbc = jdbc;
		this.people = people;
		this.clock = clock;
	}

	/** Whether these two may have a conversation, and why not. */
	String refusal(People.Person me, People.Person other) {
		if (other == null || me.id().equals(other.id())) {
			return "You cannot message this person.";
		}
		if (me.role() == Role.ADMIN || other.role() == Role.ADMIN) {
			return "You cannot message this person.";
		}
		if (!me.patient() && !other.patient()) {
			return null;
		}
		People.Person patient = me.patient() ? me : other;
		People.Person staff = me.patient() ? other : me;
		if (staff.patient()) {
			return "Patients cannot message each other.";
		}
		if (staff.role() != Role.DOCTOR) {
			return "Patients message their doctor only.";
		}
		Integer booked = jdbc.queryForObject("""
				SELECT count(*) FROM appointment WHERE patient_id = ? AND doctors_id = ? AND status <> 'CANCELLED'
				""", Integer.class, patient.id(), staff.id());
		return booked != null && booked > 0 ? null : "You can message a doctor once you have booked with them.";
	}

	@Transactional
	public Summary with(UUID meId, UUID otherId) {
		People.Person me = people.find(meId);
		People.Person other = people.find(otherId);
		String no = me == null ? "You cannot message this person." : refusal(me, other);
		if (no != null) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, no);
		}
		String key = meId.compareTo(otherId) < 0 ? meId + ":" + otherId : otherId + ":" + meId;
		String kind = me.patient() || other.patient() ? "PATIENT" : "STAFF";
		// ON CONFLICT: two people opening the thread at the same moment still get one.
		jdbc.update("INSERT INTO conversation (kind, pair_key) VALUES (?, ?) ON CONFLICT (pair_key) DO NOTHING", kind, key);
		UUID id = jdbc.queryForObject("SELECT id FROM conversation WHERE pair_key = ?", UUID.class, key);
		for (UUID u : List.of(meId, otherId)) {
			jdbc.update("INSERT INTO conversation_member (conversation_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING", id, u);
		}
		return summary(id, meId);
	}

	public List<Summary> mine(UUID meId) {
		List<UUID> ids = jdbc.queryForList("""
				SELECT c.id FROM conversation c JOIN conversation_member m ON m.conversation_id = c.id
				WHERE m.user_id = ? ORDER BY coalesce(c.last_message_at, c.created_at) DESC LIMIT 100
				""", UUID.class, meId);
		return ids.stream().map((id) -> summary(id, meId)).filter((s) -> s.with() != null).toList();
	}

	public boolean member(UUID conversationId, UUID userId) {
		Integer n = jdbc.queryForObject("SELECT count(*) FROM conversation_member WHERE conversation_id = ? AND user_id = ?",
				Integer.class, conversationId, userId);
		return n != null && n > 0;
	}

	/** The other person in a two-person conversation. */
	public UUID other(UUID conversationId, UUID meId) {
		return jdbc.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ? AND user_id <> ?",
				UUID.class, conversationId, meId).stream().findFirst().orElse(null);
	}

	public String kind(UUID conversationId) {
		return jdbc.queryForObject("SELECT kind FROM conversation WHERE id = ?", String.class, conversationId);
	}

	Summary summary(UUID id, UUID meId) {
		UUID otherId = other(id, meId);
		People.Person o = otherId == null ? null : people.find(otherId);
		Contact with = o == null ? null : new Contact(o.id(), o.name(), o.role().name(), o.sub());
		Last last = jdbc.query("""
				SELECT body, sent_at, sender_id FROM message WHERE conversation_id = ? ORDER BY id DESC LIMIT 1
				""", (rs, i) -> new Last(rs.getString(1), rs.getObject(2, OffsetDateTime.class),
				meId.equals(rs.getObject(3, UUID.class))), id).stream().findFirst().orElse(null);
		Integer unread = jdbc.queryForObject("""
				SELECT count(*) FROM message x JOIN conversation_member m ON m.conversation_id = x.conversation_id AND m.user_id = ?
				WHERE x.conversation_id = ? AND x.sender_id <> ? AND (m.last_read_at IS NULL OR x.sent_at > m.last_read_at)
				""", Integer.class, meId, id, meId);
		UUID call = jdbc.queryForList("SELECT id FROM call WHERE conversation_id = ? AND status IN ('RINGING', 'LIVE')",
				UUID.class, id).stream().findFirst().orElse(null);
		return new Summary(id, kind(id), with, last, unread == null ? 0 : unread, call);
	}

	/** The conversation with its newest 200 messages and calls, oldest first. Marks it read. */
	@Transactional
	public MessageViews.Thread thread(UUID id, UUID meId) {
		requireMember(id, meId);
		List<Item> items = new ArrayList<>(jdbc.query("""
				SELECT id, sender_id, body, sent_at FROM message WHERE conversation_id = ? ORDER BY id DESC LIMIT 200
				""", (rs, i) -> new Item("MESSAGE", rs.getLong(1), null, meId.equals(rs.getObject(2, UUID.class)), rs.getString(3),
				rs.getObject(4, OffsetDateTime.class), null, null, null), id));
		items.addAll(jdbc.query("""
				SELECT id, started_by, created_at, status, video, answered_at, ended_at FROM call
				WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 50
				""", (rs, i) -> callItem(rs, meId), id));
		items.sort(Comparator.comparing(Item::at));
		jdbc.update("UPDATE conversation_member SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?", now(), id, meId);
		return new MessageViews.Thread(summary(id, meId), items);
	}

	private static Item callItem(ResultSet rs, UUID meId) throws SQLException {
		OffsetDateTime answered = rs.getObject(6, OffsetDateTime.class);
		OffsetDateTime ended = rs.getObject(7, OffsetDateTime.class);
		Integer secs = answered != null && ended != null ? (int) java.time.Duration.between(answered, ended).toSeconds() : null;
		return new Item("CALL", 0, rs.getObject(1, UUID.class), meId.equals(rs.getObject(2, UUID.class)), null,
				rs.getObject(3, OffsetDateTime.class), rs.getString(4), rs.getBoolean(5), secs);
	}

	@Transactional
	public Item send(UUID id, UUID meId, String text) {
		requireMember(id, meId);
		UUID otherId = other(id, meId);
		// Rules can change after a thread starts (for example a staff member leaves), so check again.
		String no = refusal(people.find(meId), otherId == null ? null : people.find(otherId));
		if (no != null) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, no);
		}
		OffsetDateTime at = now();
		Long msgId = jdbc.queryForObject("INSERT INTO message (conversation_id, sender_id, body, sent_at) VALUES (?, ?, ?, ?) RETURNING id",
				Long.class, id, meId, text.strip(), at);
		jdbc.update("UPDATE conversation SET last_message_at = ? WHERE id = ?", at, id);
		jdbc.update("UPDATE conversation_member SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?", at, id, meId);
		return new Item("MESSAGE", msgId == null ? 0 : msgId, null, true, text.strip(), at, null, null, null);
	}

	/** People this person can start a conversation with. */
	public List<Contact> contacts(UUID meId) {
		People.Person me = people.find(meId);
		if (me == null) {
			return List.of();
		}
		List<UUID> ids;
		if (me.patient()) {
			ids = jdbc.queryForList("SELECT DISTINCT doctors_id FROM appointment WHERE patient_id = ? AND status <> 'CANCELLED'", UUID.class, meId);
		}
		else {
			ids = new ArrayList<>(jdbc.queryForList("SELECT id FROM doctor ORDER BY last_name", UUID.class));
			ids.addAll(jdbc.queryForList("SELECT id FROM staff WHERE active ORDER BY first_name", UUID.class));
			if (me.role() == Role.DOCTOR) {
				ids.addAll(jdbc.queryForList("""
						SELECT DISTINCT patient_id FROM appointment WHERE doctors_id = ? AND status <> 'CANCELLED'
						""", UUID.class, meId));
			}
		}
		return ids.stream().filter((u) -> !u.equals(meId)).map(people::find)
			.filter((p) -> p != null && refusal(me, p) == null)
			.map((p) -> new Contact(p.id(), p.name(), p.role().name(), p.sub())).toList();
	}

	public int unread(UUID meId) {
		Integer n = jdbc.queryForObject("""
				SELECT count(*) FROM message x JOIN conversation_member m ON m.conversation_id = x.conversation_id
				WHERE m.user_id = ? AND x.sender_id <> ? AND (m.last_read_at IS NULL OR x.sent_at > m.last_read_at)
				""", Integer.class, meId, meId);
		return n == null ? 0 : n;
	}

	void requireMember(UUID id, UUID meId) {
		if (!member(id, meId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this conversation.");
		}
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock);
	}

}
