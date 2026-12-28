package com.hospitalManagement.demo.emergency;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Services that bring people in (road safety, police, fire, the state ambulance). Each
 * has its own code in a link that opens on any phone with no sign-in, to say who is on
 * the way. The link never asks who is paying.
 */
@Service
public class PartnerService {

	public enum What {

		ROAD_CRASH, FALL, FIRE, ASSAULT, OTHER

	}

	public record NewPartner(@NotBlank @Size(max = 120) String name, @NotBlank @Size(max = 120) String kind) {
	}

	public record Partner(UUID id, String name, String kind, String code, boolean active, int thisMonth,
			OffsetDateTime createdAt) {
	}

	public record Notice(UUID id, String partner, String what, int reds, int ambers, int greens, int etaMinutes,
			String note, OffsetDateTime sentAt, OffsetDateTime expectedAt, String seenBy, OffsetDateTime seenAt) {
	}

	public record Overview(List<Partner> partners, List<Notice> recent, String erLine, boolean listedWith112) {
	}

	/** What the link shows: only the partner's own name. */
	public record LinkCheck(String partner, String erLine) {
	}

	public record NewNotice(@NotNull What what, @Min(0) @Max(20) int reds, @Min(0) @Max(20) int ambers,
			@Min(0) @Max(20) int greens, @Min(0) @Max(240) int etaMinutes, @Size(max = 300) String note) {
	}

	private static final String LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

	private static final Map<String, String> WHAT_WORD = Map.of("ROAD_CRASH", "Road crash", "FALL", "Fall", "FIRE",
			"Fire", "ASSAULT", "Assault", "OTHER", "Other");

	private final JdbcTemplate jdbc;

	private final StaffNames staffNames;

	private final Clock clock;

	private final String erLine;

	private final SecureRandom random = new SecureRandom();

	public PartnerService(JdbcTemplate jdbc, StaffNames staffNames, Clock clock, @Value("${er.line:}") String erLine) {
		this.jdbc = jdbc;
		this.staffNames = staffNames;
		this.clock = clock;
		this.erLine = erLine == null || erLine.isBlank() ? null : erLine.trim();
	}

	static String whatWord(String what) {
		return WHAT_WORD.getOrDefault(what, what);
	}

	// ---- The admin
	// -----------------------------------------------------------------------

	public Overview overview() {
		OffsetDateTime month = LocalDate.now(clock.withZone(ClockConfig.LAGOS))
			.withDayOfMonth(1)
			.atStartOfDay(ClockConfig.LAGOS)
			.toOffsetDateTime();
		List<Partner> partners = jdbc.query("""
				SELECT p.id, p.name, p.kind, p.code, p.active, p.created_at,
				    (SELECT count(*) FROM partner_notice n WHERE n.partner_id = p.id AND n.sent_at >= ?)
				FROM er_partner p ORDER BY p.active DESC, p.name
				""",
				(rs, i) -> new Partner(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						show(rs.getString(4)), rs.getBoolean(5), rs.getInt(7), rs.getObject(6, OffsetDateTime.class)),
				month);
		boolean listed = Boolean.TRUE
			.equals(jdbc.queryForObject("SELECT listed_with_112 FROM emergency_settings", Boolean.class));
		return new Overview(partners, notices(OffsetDateTime.now(clock).minusDays(7), 20), erLine, listed);
	}

	@Transactional
	public Partner add(NewPartner in, UUID by) {
		if (jdbc.queryForObject("SELECT count(*) FROM er_partner WHERE lower(name) = lower(?)", Integer.class,
				in.name().trim()) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "There is already a partner with that name.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update("INSERT INTO er_partner (id, name, kind, code, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
				id, in.name().trim(), in.kind().trim(), freshCode(), by, OffsetDateTime.now(clock));
		return one(id);
	}

	/** A new code: the old link stops working at once. */
	@Transactional
	public Partner newCode(UUID id) {
		if (jdbc.update("UPDATE er_partner SET code = ? WHERE id = ?", freshCode(), id) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that partner.");
		}
		return one(id);
	}

	@Transactional
	public Partner setActive(UUID id, boolean active) {
		if (jdbc.update("UPDATE er_partner SET active = ? WHERE id = ?", active, id) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that partner.");
		}
		return one(id);
	}

	// ---- The partner's link (no sign-in)
	// --------------------------------------------------

	public LinkCheck check(String code) {
		return new LinkCheck((String) partnerByCode(code)[1], erLine);
	}

	@Transactional
	public Notice notify(String code, NewNotice in) {
		Object[] p = partnerByCode(code);
		if (in.reds() + in.ambers() + in.greens() < 1) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Say how many people you are bringing.");
		}
		UUID id = UUID.randomUUID();
		String note = in.note() == null || in.note().isBlank() ? null : in.note().trim();
		jdbc.update("""
				INSERT INTO partner_notice (id, partner_id, what, reds, ambers, greens, eta_minutes, note, sent_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				""", id, p[0], in.what().name(), in.reds(), in.ambers(), in.greens(), in.etaMinutes(), note,
				OffsetDateTime.now(clock));
		return notices("WHERE n.id = ?", id).get(0);
	}

	// ---- The emergency team
	// --------------------------------------------------------------

	@Transactional
	public Notice seen(UUID id, UUID by) {
		if (jdbc.update("UPDATE partner_notice SET seen_by = ?, seen_at = ? WHERE id = ? AND seen_at IS NULL", by,
				OffsetDateTime.now(clock), id) == 0
				&& jdbc.queryForObject("SELECT count(*) FROM partner_notice WHERE id = ?", Integer.class, id) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that notice.");
		}
		return notices("WHERE n.id = ?", id).get(0);
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private Object[] partnerByCode(String code) {
		String c = code == null ? "" : code.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
		List<Object[]> p = jdbc.query("SELECT id, name FROM er_partner WHERE code = ? AND active",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2) }, c);
		if (p.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND,
					"This link's code isn't one we know. Call the emergency team and they will take it by phone.");
		}
		return p.get(0);
	}

	private Partner one(UUID id) {
		return overview().partners().stream().filter(p -> p.id().equals(id)).findFirst().orElseThrow();
	}

	private List<Notice> notices(OffsetDateTime since, int limit) {
		return notices("WHERE n.sent_at >= ? ORDER BY n.sent_at DESC LIMIT " + limit, since);
	}

	private List<Notice> notices(String where, Object... args) {
		return jdbc
			.query("""
					SELECT n.id, p.name, n.what, n.reds, n.ambers, n.greens, n.eta_minutes, n.note, n.sent_at, n.seen_by, n.seen_at
					FROM partner_notice n JOIN er_partner p ON p.id = n.partner_id
					"""
					+ where, (rs, i) -> {
						OffsetDateTime sent = rs.getObject(9, OffsetDateTime.class);
						return new Notice(rs.getObject(1, UUID.class), rs.getString(2), whatWord(rs.getString(3)),
								rs.getInt(4), rs.getInt(5), rs.getInt(6), rs.getInt(7), rs.getString(8), sent,
								sent.plusMinutes(rs.getInt(7)), staffNames.of(rs.getObject(10, UUID.class)),
								rs.getObject(11, OffsetDateTime.class));
					}, args);
	}

	private String freshCode() {
		for (int tries = 0; tries < 10; tries++) {
			StringBuilder b = new StringBuilder();
			for (int i = 0; i < 8; i++) {
				b.append(LETTERS.charAt(random.nextInt(LETTERS.length())));
			}
			String code = b.toString();
			if (jdbc.queryForObject("SELECT count(*) FROM er_partner WHERE code = ?", Integer.class, code) == 0) {
				return code;
			}
		}
		throw new IllegalStateException("Could not make a partner code");
	}

	/** Shown as XXXX-XXXX so it is easy to read out. */
	private static String show(String code) {
		return code.length() == 8 ? code.substring(0, 4) + "-" + code.substring(4) : code;
	}

}
