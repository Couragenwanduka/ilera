package com.hospitalManagement.demo.emergency;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.sms.SmsService;
import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Paging a doctor in an emergency, and stepping up when they do not answer: a phone
 * alert, then a phone call, then the ward speakers, then the next doctor on duty. This
 * records what is due and when; ringing phones and speakers is not connected yet. A
 * speaker only ever says the doctor's name and the place, never the patient.
 */
@Service
public class PagingService {

	public enum Answer {

		COMING, CANT

	}

	public enum Voice {

		GENERATED, RECORDED

	}

	public record NewPage(UUID caseId, @NotNull UUID doctorId, @NotBlank @Size(max = 60) String place,
			@NotBlank @Size(max = 200) String summary) {
	}

	public record Reply(@NotNull Answer answer, UUID passTo) {
	}

	public record Step(String key, String label, int afterSeconds, OffsetDateTime dueAt, String state,
			List<String> wards) {
	}

	public record PageView(UUID id, UUID caseId, UUID doctorId, String doctor, String place, String summary,
			String pagedBy, OffsetDateTime pagedAt, String answer, OffsetDateTime answeredAt, UUID passedTo,
			String passedToDoctor, OffsetDateTime closedAt, String speakerWords, List<Step> steps) {
	}

	public record WardQuiet(UUID wardId, String name, boolean quietAtNight) {
	}

	public record Settings(int callAfter, int speakerAfter, int nextAfter, LocalTime quietFrom, LocalTime quietTo,
			String voice, List<String> languages, boolean listedWith112, List<WardQuiet> wards, String updatedBy,
			OffsetDateTime updatedAt) {
	}

	public record NewSettings(@Min(5) @Max(600) int callAfter, @Min(10) @Max(600) int speakerAfter,
			@Min(15) @Max(600) int nextAfter, @NotNull LocalTime quietFrom, @NotNull LocalTime quietTo,
			@NotNull Voice voice, @NotEmpty @Size(max = 6) List<@NotBlank @Size(max = 20) String> languages,
			boolean listedWith112, List<UUID> quietWards) {
	}

	private final JdbcTemplate jdbc;

	private final StaffNames staffNames;

	private final Clock clock;

	private final boolean scheduled;

	private final SmsService sms;

	public PagingService(JdbcTemplate jdbc, StaffNames staffNames, Clock clock,
			@Value("${paging.scheduled:true}") boolean scheduled, SmsService sms) {
		this.sms = sms;
		this.jdbc = jdbc;
		this.staffNames = staffNames;
		this.clock = clock;
		this.scheduled = scheduled;
	}

	// ---- Pages
	// ---------------------------------------------------------------------------

	@Transactional
	public PageView page(NewPage in, UUID by) {
		if (in.caseId() != null) {
			List<String> s = jdbc.queryForList("SELECT status FROM er_case WHERE id = ?", String.class, in.caseId());
			if (s.isEmpty()) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that emergency.");
			}
			if (!"OPEN".equals(s.get(0))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "This emergency is closed.");
			}
		}
		doctorExists(in.doctorId());
		UUID id = insert(in.caseId(), in.doctorId(), in.place().trim(), in.summary().trim(), by);
		caseEvent(in.caseId(), by, "Paged " + staffNames.of(in.doctorId()));
		return view(id);
	}

	/**
	 * "I'm coming" or "I can't". Can't passes the page on at once, to the doctor named or
	 * the next one free.
	 */
	@Transactional
	public PageView reply(UUID id, Reply in, UUID doctorId) {
		Object[] p = row(id);
		if (!doctorId.equals(p[1])) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This page is for another doctor.");
		}
		if (p[2] != null || p[3] != null || p[4] != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This page is already answered or passed on.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update("UPDATE emergency_page SET answer = ?, answered_at = ? WHERE id = ?", in.answer().name(), now, id);
		UUID caseId = (UUID) p[0];
		if (in.answer() == Answer.COMING) {
			caseEvent(caseId, doctorId, staffNames.of(doctorId) + " is coming");
		}
		else {
			caseEvent(caseId, doctorId, staffNames.of(doctorId) + " can't come");
			if (in.passTo() != null) {
				doctorExists(in.passTo());
			}
			passOn(id, in.passTo(), doctorId);
		}
		return view(id);
	}

	/**
	 * Pages still waiting for me, and ones I said I'm coming to in the last two hours.
	 */
	public List<PageView> mine(UUID doctorId) {
		return jdbc.queryForList("""
				SELECT id FROM emergency_page WHERE doctor_id = ? AND closed_at IS NULL AND passed_to IS NULL
				  AND (answer IS NULL OR (answer = 'COMING' AND answered_at >= ?)) ORDER BY paged_at DESC
				""", UUID.class, doctorId, OffsetDateTime.now(clock).minusHours(2)).stream().map(this::view).toList();
	}

	public List<PageView> forCase(UUID caseId) {
		return jdbc
			.queryForList("SELECT id FROM emergency_page WHERE case_id = ? ORDER BY paged_at", UUID.class, caseId)
			.stream()
			.map(this::view)
			.toList();
	}

	void closeForCase(UUID caseId) {
		jdbc.update("UPDATE emergency_page SET closed_at = ? WHERE case_id = ? AND closed_at IS NULL",
				OffsetDateTime.now(clock), caseId);
	}

	public PageView view(UUID id) {
		List<PageView> found = jdbc.query(
				"""
						SELECT p.id, p.case_id, p.doctor_id, p.place, p.summary, p.paged_by, p.paged_at, p.answer, p.answered_at, p.passed_to,
						    p.closed_at, q.doctor_id, p.passed_at, d.last_name
						FROM emergency_page p JOIN doctor d ON d.id = p.doctor_id LEFT JOIN emergency_page q ON q.id = p.passed_to
						WHERE p.id = ?
						""",
				(rs, i) -> {
					OffsetDateTime paged = rs.getObject(7, OffsetDateTime.class);
					OffsetDateTime answered = rs.getObject(9, OffsetDateTime.class);
					OffsetDateTime passed = rs.getObject(13, OffsetDateTime.class);
					OffsetDateTime closed = rs.getObject(11, OffsetDateTime.class);
					String place = rs.getString(4);
					return new PageView(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
							rs.getObject(3, UUID.class), staffNames.of(rs.getObject(3, UUID.class)), place,
							rs.getString(5), staffNames.of(rs.getObject(6, UUID.class)), paged, rs.getString(8),
							answered, rs.getObject(10, UUID.class), staffNames.of(rs.getObject(12, UUID.class)), closed,
							speakerWords(rs.getString(14), place),
							steps(paged, answered, passed, rs.getObject(10) != null, closed));
				}, id);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that page.");
		}
		return found.get(0);
	}

	/**
	 * Every 10 seconds: a page nobody answered in time goes to the next doctor on duty.
	 */
	@Scheduled(fixedDelayString = "PT10S", initialDelayString = "PT30S")
	public void scheduledStepUp() {
		if (scheduled) {
			stepUp();
		}
	}

	@Transactional
	public int stepUp() {
		int next = settingInt("next_after");
		List<UUID> due = jdbc.queryForList(
				"""
						SELECT id FROM emergency_page WHERE answer IS NULL AND passed_at IS NULL AND closed_at IS NULL AND paged_at <= ?
						FOR UPDATE SKIP LOCKED
						""",
				UUID.class, OffsetDateTime.now(clock).minusSeconds(next));
		int moved = 0;
		for (UUID id : due) {
			if (passOn(id, null, null) != null) {
				moved++;
			}
		}
		return moved;
	}

	/**
	 * A new page to the next doctor, with the same place and summary. Returns null when
	 * nobody else is on duty: the first page then stays open and the case says so.
	 */
	private UUID passOn(UUID id, UUID to, UUID by) {
		Object[] p = row(id);
		UUID caseId = (UUID) p[0];
		UUID next = to != null ? to : nextDoctor(id);
		OffsetDateTime now = OffsetDateTime.now(clock);
		if (next == null) {
			if (by == null) {
				// Only say it once: mark the page passed to nobody by closing the
				// step-up.
				jdbc.update("UPDATE emergency_page SET passed_at = ? WHERE id = ? AND passed_at IS NULL", now, id);
			}
			caseEvent(caseId, by, "No other doctor is on duty to page. Call the head of department.");
			return null;
		}
		String[] text = jdbc.queryForObject("SELECT place, summary FROM emergency_page WHERE id = ?",
				(rs, i) -> new String[] { rs.getString(1), rs.getString(2) }, id);
		UUID newId = insert(caseId, next, text[0], text[1], by == null ? (UUID) p[5] : by);
		jdbc.update("UPDATE emergency_page SET passed_to = ?, passed_at = ? WHERE id = ?", newId, now, id);
		caseEvent(caseId, by, (by == null ? "No answer from " + staffNames.of((UUID) p[1]) + ". " : "") + "Paged "
				+ staffNames.of(next));
		return newId;
	}

	/**
	 * The next doctor: working now (Lagos time), not away, not already paged for this
	 * emergency, with the fewest open pages.
	 */
	private UUID nextDoctor(UUID pageId) {
		ZonedDateTime now = ZonedDateTime.now(clock.withZone(ClockConfig.LAGOS));
		List<UUID> chain = chain(pageId);
		List<UUID> already = jdbc.queryForList("SELECT doctor_id FROM emergency_page WHERE id = ANY(?)", UUID.class,
				(Object) chain.toArray(UUID[]::new));
		List<UUID> picks = jdbc.queryForList(
				"""
						SELECT d.id FROM doctor d
						WHERE coalesce(d.is_available, true) AND d.start_time <= ? AND d.end_time > ?
						  AND NOT (d.id = ANY(?))
						  AND NOT EXISTS (SELECT 1 FROM doctor_time_off t WHERE t.doctor_id = d.id AND t.day = ? AND t.starts <= ? AND t.ends > ?)
						ORDER BY (SELECT count(*) FROM emergency_page p WHERE p.doctor_id = d.id AND p.closed_at IS NULL
						              AND p.passed_to IS NULL AND (p.answer IS NULL OR p.answer = 'COMING')), d.last_name
						LIMIT 1
						""",
				UUID.class, now.toLocalTime(), now.toLocalTime(), already.toArray(UUID[]::new), now.toLocalDate(),
				now.toLocalTime(), now.toLocalTime());
		if (!picks.isEmpty()) {
			return picks.get(0);
		}
		// Nobody working: the doctor on call tonight (from 18:00, or last night's until
		// 08:00).
		LocalDate night = now.toLocalTime().isBefore(OnCallService.ENDS) ? now.toLocalDate().minusDays(1)
				: now.toLocalDate();
		if (!OnCallService.covers(now.toLocalTime())) {
			return null;
		}
		List<UUID> onCall = jdbc.queryForList("""
				SELECT d.id FROM doctor_on_call o JOIN doctor d ON d.id = o.doctor_id
				WHERE o.on_date = ? AND coalesce(d.is_available, true) AND NOT (d.id = ANY(?))
				ORDER BY (SELECT count(*) FROM emergency_page p WHERE p.doctor_id = d.id AND p.closed_at IS NULL
				              AND p.passed_to IS NULL AND (p.answer IS NULL OR p.answer = 'COMING')), d.last_name
				LIMIT 1
				""", UUID.class, night, already.toArray(UUID[]::new));
		return onCall.isEmpty() ? null : onCall.get(0);
	}

	/** This page and the ones before it, back to the first. */
	private List<UUID> chain(UUID pageId) {
		List<UUID> out = new ArrayList<>();
		UUID cur = pageId;
		while (cur != null && out.size() < 50) {
			out.add(cur);
			List<UUID> prev = jdbc.queryForList("SELECT id FROM emergency_page WHERE passed_to = ?", UUID.class, cur);
			cur = prev.isEmpty() ? null : prev.get(0);
		}
		return out;
	}

	private List<Step> steps(OffsetDateTime paged, OffsetDateTime answered, OffsetDateTime passed,
			boolean passedToSomeone, OffsetDateTime closed) {
		Object[] s = jdbc.queryForObject(
				"SELECT call_after, speaker_after, next_after, quiet_from, quiet_to FROM emergency_settings",
				(rs, i) -> new Object[] { rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getObject(4, LocalTime.class),
						rs.getObject(5, LocalTime.class) });
		OffsetDateTime stop = answered != null ? answered : closed;
		OffsetDateTime now = OffsetDateTime.now(clock);
		List<Step> out = new ArrayList<>();
		String[][] defs = { { "ALERT", "Alert on their phone, through silent" }, { "CALL", "Phone call to them" },
				{ "SPEAKER", "Ward speakers call their name" }, { "NEXT", "The next doctor on duty is paged" } };
		int[] after = { 0, (int) s[0], (int) s[1], (int) s[2] };
		for (int i = 0; i < 4; i++) {
			OffsetDateTime due = paged.plusSeconds(after[i]);
			String state;
			if (i == 3) {
				state = passedToSomeone ? "DONE"
						: passed != null ? "NO_ONE_FREE" : stop != null ? "SKIPPED" : "WAITING";
			}
			else if (stop != null && !due.isBefore(stop)) {
				state = "SKIPPED";
			}
			else {
				state = !due.isAfter(stop != null ? stop : now) ? "DONE" : "WAITING";
			}
			List<String> wards = i == 2 ? speakerWards(due, (LocalTime) s[3], (LocalTime) s[4]) : List.of();
			out.add(new Step(defs[i][0], defs[i][1], after[i], due, state, wards));
		}
		return out;
	}

	/**
	 * Emergency and intensive care always hear it; wards set to quiet do not, at night.
	 */
	private List<String> speakerWards(OffsetDateTime at, LocalTime from, LocalTime to) {
		LocalTime t = at.atZoneSameInstant(ClockConfig.LAGOS).toLocalTime();
		boolean night = from.isAfter(to) ? (!t.isBefore(from) || t.isBefore(to))
				: (!t.isBefore(from) && t.isBefore(to));
		List<String> out = new ArrayList<>(List.of("Emergency"));
		out.addAll(jdbc.queryForList("SELECT name FROM ward WHERE NOT (? AND quiet_at_night) ORDER BY position",
				String.class, night));
		return out;
	}

	private static String speakerWords(String lastName, String place) {
		String line = "Dr " + lastName + ", emergency, " + place + ".";
		return line + " " + line;
	}

	// ---- Settings
	// ------------------------------------------------------------------------

	public Settings settings() {
		List<WardQuiet> wards = jdbc.query("SELECT id, name, quiet_at_night FROM ward ORDER BY position",
				(rs, i) -> new WardQuiet(rs.getObject(1, UUID.class), rs.getString(2), rs.getBoolean(3)));
		return jdbc.queryForObject(
				"""
						SELECT call_after, speaker_after, next_after, quiet_from, quiet_to, voice, languages, listed_with_112, updated_by, updated_at
						FROM emergency_settings
						""",
				(rs, i) -> new Settings(rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getObject(4, LocalTime.class),
						rs.getObject(5, LocalTime.class), rs.getString(6),
						List.of((String[]) rs.getArray(7).getArray()), rs.getBoolean(8), wards,
						staffNames.of(rs.getObject(9, UUID.class)), rs.getObject(10, OffsetDateTime.class)));
	}

	@Transactional
	public Settings save(NewSettings in, UUID by) {
		if (!(in.callAfter() < in.speakerAfter() && in.speakerAfter() < in.nextAfter())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each step should come after the one before it.");
		}
		if (in.speakerAfter() - in.callAfter() < 15 || in.nextAfter() - in.speakerAfter() < 15) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Leave at least 15 seconds between steps.");
		}
		List<String> langs = in.languages().stream().map(String::trim).distinct().toList();
		jdbc.update(
				"""
						UPDATE emergency_settings SET call_after = ?, speaker_after = ?, next_after = ?, quiet_from = ?, quiet_to = ?, voice = ?,
						    languages = ?::varchar(20)[], listed_with_112 = ?, updated_by = ?, updated_at = ?
						""",
				in.callAfter(), in.speakerAfter(), in.nextAfter(), in.quietFrom(), in.quietTo(), in.voice().name(),
				"{" + String.join(",", langs.stream().map(l -> "\"" + l.replace("\"", "") + "\"").toList()) + "}",
				in.listedWith112(), by, OffsetDateTime.now(clock));
		if (in.quietWards() != null) {
			jdbc.update("UPDATE ward SET quiet_at_night = (id = ANY(?))",
					(Object) in.quietWards().toArray(UUID[]::new));
		}
		return settings();
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private UUID insert(UUID caseId, UUID doctorId, String place, String summary, UUID by) {
		UUID id = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO emergency_page (id, case_id, doctor_id, place, summary, paged_by, paged_at) VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				id, caseId, doctorId, place, summary, by, OffsetDateTime.now(clock));
		// The phone alert. The place only: never the summary, which can name the patient.
		sms.sendAfterCommit(SmsService.Kind.EMERGENCY_PAGE, id, SmsService.Who.DOCTOR, doctorId,
				"Ìlera emergency: you are paged to " + place + ". Open the staff app to answer.");
		return id;
	}

	/** [case, doctor, answer, passed_to, closed_at, paged_by] */
	private Object[] row(UUID id) {
		List<Object[]> r = jdbc.query(
				"SELECT case_id, doctor_id, answer, passed_to, closed_at, paged_by FROM emergency_page WHERE id = ?",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
						rs.getObject(4, UUID.class), rs.getObject(5), rs.getObject(6, UUID.class) },
				id);
		if (r.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that page.");
		}
		return r.get(0);
	}

	private void doctorExists(UUID id) {
		if (jdbc.queryForObject("SELECT count(*) FROM doctor WHERE id = ?", Integer.class, id) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that doctor.");
		}
	}

	private int settingInt(String column) {
		return jdbc.queryForObject("SELECT " + column + " FROM emergency_settings", Integer.class);
	}

	private void caseEvent(UUID caseId, UUID by, String text) {
		if (caseId != null) {
			jdbc.update("INSERT INTO er_case_event (case_id, at, by_user, text) VALUES (?, ?, ?, ?)", caseId,
					OffsetDateTime.now(clock), by, text.length() > 300 ? text.substring(0, 300) : text);
		}
	}

}
