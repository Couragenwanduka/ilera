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
 * Two-person conversations. Staff may message any staff member. A patient and a doctor
 * may message each other once the patient has booked with that doctor. Nobody else
 * messages patients.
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
		jdbc.update("INSERT INTO conversation (kind, pair_key) VALUES (?, ?) ON CONFLICT (pair_key) DO NOTHING", kind,
				key);
		UUID id = jdbc.queryForObject("SELECT id FROM conversation WHERE pair_key = ?", UUID.class, key);
		for (UUID u : List.of(meId, otherId)) {
			jdbc.update(
					"INSERT INTO conversation_member (conversation_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
					id, u);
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
		Integer n = jdbc.queryForObject(
				"SELECT count(*) FROM conversation_member WHERE conversation_id = ? AND user_id = ?", Integer.class,
				conversationId, userId);
		return n != null && n > 0;
	}

	/** The other person in a two-person conversation. */
	public UUID other(UUID conversationId, UUID meId) {
		return jdbc
			.queryForList("SELECT user_id FROM conversation_member WHERE conversation_id = ? AND user_id <> ?",
					UUID.class, conversationId, meId)
			.stream()
			.findFirst()
			.orElse(null);
	}

	public String kind(UUID conversationId) {
		return jdbc.queryForObject("SELECT kind FROM conversation WHERE id = ?", String.class, conversationId);
	}

	Summary summary(UUID id, UUID meId) {
		UUID otherId = other(id, meId);
		People.Person o = otherId == null ? null : people.find(otherId);
		Contact with = o == null ? null : new Contact(o.id(), o.name(), o.role().name(), o.sub());
		Last last = jdbc
			.query("""
					SELECT body, sent_at, sender_id FROM message WHERE conversation_id = ? ORDER BY id DESC LIMIT 1
					""",
					(rs, i) -> new Last(rs.getString(1), rs.getObject(2, OffsetDateTime.class),
							meId.equals(rs.getObject(3, UUID.class))),
					id)
			.stream()
			.findFirst()
			.orElse(null);
		Integer unread = jdbc.queryForObject(
				"""
						SELECT count(*) FROM message x JOIN conversation_member m ON m.conversation_id = x.conversation_id AND m.user_id = ?
						WHERE x.conversation_id = ? AND x.sender_id <> ? AND (m.last_read_at IS NULL OR x.sent_at > m.last_read_at)
						""",
				Integer.class, meId, id, meId);
		UUID call = jdbc
			.queryForList("SELECT id FROM call WHERE conversation_id = ? AND status IN ('RINGING', 'LIVE')", UUID.class,
					id)
			.stream()
			.findFirst()
			.orElse(null);
		return new Summary(id, kind(id), with, last, unread == null ? 0 : unread, call);
	}

	/**
	 * The conversation with its newest 200 messages and calls, oldest first. Marks it
	 * read.
	 */
	@Transactional
	public MessageViews.Thread thread(UUID id, UUID meId) {
		requireMember(id, meId);
		List<Item> items = new ArrayList<>(jdbc.query(
				"""
						SELECT x.id, x.sender_id, x.body, x.sent_at, a.id, a.name, a.mime, a.size_bytes
						FROM message x LEFT JOIN message_attachment a ON a.message_id = x.id
						WHERE x.conversation_id = ? ORDER BY x.id DESC LIMIT 200
						""", (rs,
						i) -> new Item("MESSAGE", rs.getLong(1), null, meId.equals(rs.getObject(2, UUID.class)),
								rs.getString(3), rs.getObject(4, OffsetDateTime.class), null, null, null,
								rs.getObject(5) == null ? null : new MessageViews.Attachment(
										rs.getObject(5, UUID.class), rs.getString(6), rs.getString(7), rs.getInt(8))),
				id));
		items.addAll(jdbc.query("""
				SELECT id, started_by, created_at, status, video, answered_at, ended_at FROM call
				WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 50
				""", (rs, i) -> callItem(rs, meId), id));
		items.sort(Comparator.comparing(Item::at));
		jdbc.update("UPDATE conversation_member SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?", now(),
				id, meId);
		return new MessageViews.Thread(summary(id, meId), items);
	}

	private static Item callItem(ResultSet rs, UUID meId) throws SQLException {
		OffsetDateTime answered = rs.getObject(6, OffsetDateTime.class);
		OffsetDateTime ended = rs.getObject(7, OffsetDateTime.class);
		Integer secs = answered != null && ended != null ? (int) java.time.Duration.between(answered, ended).toSeconds()
				: null;
		return new Item("CALL", 0, rs.getObject(1, UUID.class), meId.equals(rs.getObject(2, UUID.class)), null,
				rs.getObject(3, OffsetDateTime.class), rs.getString(4), rs.getBoolean(5), secs, null);
	}

	@Transactional
	public Item send(UUID id, UUID meId, String text) {
		requireMember(id, meId);
		UUID otherId = other(id, meId);
		// Rules can change after a thread starts (for example a staff member leaves), so
		// check again.
		String no = refusal(people.find(meId), otherId == null ? null : people.find(otherId));
		if (no != null) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, no);
		}
		OffsetDateTime at = now();
		Long msgId = jdbc.queryForObject(
				"INSERT INTO message (conversation_id, sender_id, body, sent_at) VALUES (?, ?, ?, ?) RETURNING id",
				Long.class, id, meId, text.strip(), at);
		jdbc.update("UPDATE conversation SET last_message_at = ? WHERE id = ?", at, id);
		jdbc.update("UPDATE conversation_member SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?", at, id,
				meId);
		return new Item("MESSAGE", msgId == null ? 0 : msgId, null, true, text.strip(), at, null, null, null, null);
	}

	/** Largest file that can be sent: 5 MB. */
	static final int MAX_FILE = 5 * 1024 * 1024;

	/**
	 * Sends a photo or PDF, with an optional line of text. The type is read from the
	 * file's first bytes; anything else is refused. The same rules as a message decide
	 * who may send.
	 */
	@Transactional
	public Item sendFile(UUID id, UUID meId, String text, String fileName, byte[] bytes) {
		if (bytes == null || bytes.length == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The file is empty.");
		}
		if (bytes.length > MAX_FILE) {
			throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Files can be up to 5 MB.");
		}
		String mime = sniff(bytes);
		if (mime == null) {
			throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
					"Send a photo (JPEG, PNG or WebP) or a PDF.");
		}
		String name = cleanName(fileName, mime);
		String body = text == null || text.isBlank() ? name : text.strip();
		if (body.length() > 4000) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The message is too long.");
		}
		Item sent = send(id, meId, body);
		UUID attachmentId = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO message_attachment (id, message_id, name, mime, size_bytes, sha256, bytes) VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				attachmentId, sent.id(), name, mime, bytes.length, sha256(bytes), bytes);
		return new Item(sent.type(), sent.id(), null, true, sent.text(), sent.at(), null, null, null,
				new MessageViews.Attachment(attachmentId, name, mime, bytes.length));
	}

	public record File(String name, String mime, byte[] bytes) {
	}

	/** The file, for someone in the conversation only. */
	public File file(UUID attachmentId, UUID meId) {
		List<Object[]> found = jdbc.query(
				"""
						SELECT x.conversation_id, a.name, a.mime, a.bytes FROM message_attachment a JOIN message x ON x.id = a.message_id
						WHERE a.id = ?
						""",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						rs.getBytes(4) },
				attachmentId);
		if (found.isEmpty() || !member((UUID) found.get(0)[0], meId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that file.");
		}
		Object[] f = found.get(0);
		return new File((String) f[1], (String) f[2], (byte[]) f[3]);
	}

	/** The real type from the first bytes: JPEG, PNG, WebP or PDF, else null. */
	static String sniff(byte[] b) {
		if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
			return "image/jpeg";
		}
		if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') {
			return "image/png";
		}
		if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E'
				&& b[10] == 'B' && b[11] == 'P') {
			return "image/webp";
		}
		if (b.length >= 5 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F' && b[4] == '-') {
			return "application/pdf";
		}
		return null;
	}

	/**
	 * A safe file name: no folders or odd characters, and the extension the real type
	 * has.
	 */
	static String cleanName(String given, String mime) {
		String ext = switch (mime) {
			case "image/jpeg" -> ".jpg";
			case "image/png" -> ".png";
			case "image/webp" -> ".webp";
			default -> ".pdf";
		};
		String base = given == null ? "" : given.replace('\\', '/');
		base = base.substring(base.lastIndexOf('/') + 1);
		int dot = base.lastIndexOf('.');
		if (dot > 0) {
			base = base.substring(0, dot);
		}
		base = base.replaceAll("[^A-Za-z0-9 ._()-]", "").trim();
		if (base.isEmpty()) {
			base = mime.startsWith("image/") ? "Photo" : "Document";
		}
		if (base.length() > 100) {
			base = base.substring(0, 100);
		}
		return base + ext;
	}

	private static String sha256(byte[] b) {
		try {
			return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(b));
		}
		catch (java.security.NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	/** People this person can start a conversation with. */
	public List<Contact> contacts(UUID meId) {
		People.Person me = people.find(meId);
		if (me == null) {
			return List.of();
		}
		List<UUID> ids;
		if (me.patient()) {
			ids = jdbc.queryForList(
					"SELECT DISTINCT doctors_id FROM appointment WHERE patient_id = ? AND status <> 'CANCELLED'",
					UUID.class, meId);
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
		return ids.stream()
			.filter((u) -> !u.equals(meId))
			.map(people::find)
			.filter((p) -> p != null && refusal(me, p) == null)
			.map((p) -> new Contact(p.id(), p.name(), p.role().name(), p.sub()))
			.toList();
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
