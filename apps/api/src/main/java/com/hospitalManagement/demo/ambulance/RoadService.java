package com.hospitalManagement.demo.ambulance;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * The road side of an ambulance job: holding short of an unsafe scene and calling for
 * help, where the van can take someone, and looking back at a job to learn where the
 * minutes went. Telling the police about a call for help is not connected yet: the
 * control room sees it and calls.
 */
@Service
public class RoadService {

	public enum LessonKind {

		LOST, RIGHT

	}

	public record Scene(UUID jobId, String job, String van, boolean holding, String reason, OffsetDateTime heldAt,
			OffsetDateTime clearedAt, OffsetDateTime sosAt, String sosBy, String sosSeenBy, OffsetDateTime sosSeenAt) {
	}

	public record Hold(@NotBlank @Size(max = 200) String reason) {
	}

	public record Hospital(UUID id, String name, String phone, String offers, String note, boolean active) {
	}

	public record NewHospital(@NotBlank @Size(max = 120) String name, @Size(max = 30) String phone,
			@NotBlank @Size(max = 300) String offers, @Size(max = 300) String note, boolean active) {
	}

	public record WardBeds(String ward, int free, int beds) {
	}

	public record Destinations(String us, List<WardBeds> ourBeds, List<Hospital> others) {
	}

	public record Onset(@NotNull OffsetDateTime at) {
	}

	public record Leg(String key, String label, OffsetDateTime from, OffsetDateTime to, Integer minutes) {
	}

	public record Lesson(UUID id, String kind, Integer minutes, String what, String action, String doneBy,
			OffsetDateTime doneAt, String writtenBy, OffsetDateTime writtenAt) {
	}

	public record NewLesson(@NotNull LessonKind kind, @Min(0) @Max(600) Integer minutes,
			@NotBlank @Size(max = 300) String what, @Size(max = 200) String action) {
	}

	public record LookBack(UUID jobId, String reference, String complaint, String destination, List<Leg> legs,
			Integer totalMinutes, List<Lesson> lost, List<Lesson> right) {
	}

	private final JdbcTemplate jdbc;

	private final StaffNames staffNames;

	private final Clock clock;

	public RoadService(JdbcTemplate jdbc, StaffNames staffNames, Clock clock) {
		this.jdbc = jdbc;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	// ---- Scene risk (the crew)
	// ----------------------------------------------------------

	@Transactional
	public Scene hold(UUID crewId, String reason) {
		UUID job = crewJob(crewId);
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update(
				"""
						INSERT INTO job_scene (job_id, holding, reason, held_at, cleared_at) VALUES (?, true, ?, ?, NULL)
						ON CONFLICT (job_id) DO UPDATE SET holding = true, reason = EXCLUDED.reason, held_at = EXCLUDED.held_at, cleared_at = NULL
						""",
				job, reason.trim(), now);
		event(job, crewId, "ACTION", "Holding short of the scene: " + reason.trim());
		return scene(job);
	}

	@Transactional
	public Scene clear(UUID crewId) {
		UUID job = crewJob(crewId);
		if (jdbc.update("UPDATE job_scene SET holding = false, cleared_at = ? WHERE job_id = ? AND holding",
				OffsetDateTime.now(clock), job) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The crew is not holding short.");
		}
		event(job, crewId, "ACTION", "Scene is safe; going in");
		return scene(job);
	}

	/**
	 * The crew needs help now. Recorded at once; the control room sees it on the board.
	 */
	@Transactional
	public Scene sos(UUID crewId) {
		UUID job = crewJob(crewId);
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update(
				"""
						INSERT INTO job_scene (job_id, holding, sos_at, sos_by) VALUES (?, false, ?, ?)
						ON CONFLICT (job_id) DO UPDATE SET sos_at = EXCLUDED.sos_at, sos_by = EXCLUDED.sos_by, sos_seen_by = NULL, sos_seen_at = NULL
						""",
				job, now, crewId);
		event(job, crewId, "ACTION", "CREW ASKED FOR HELP");
		return scene(job);
	}

	public Scene crewScene(UUID crewId) {
		return scene(crewJob(crewId));
	}

	public Scene scene(UUID jobId) {
		List<Scene> s = jdbc.query(
				"""
						SELECT j.id, j.reference, a.call_sign, coalesce(s.holding, false), s.reason, s.held_at, s.cleared_at, s.sos_at, s.sos_by,
						    s.sos_seen_by, s.sos_seen_at
						FROM ambulance_job j LEFT JOIN ambulance a ON a.id = j.ambulance_id LEFT JOIN job_scene s ON s.job_id = j.id WHERE j.id = ?
						""",
				(rs, i) -> new Scene(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getBoolean(4),
						rs.getString(5), rs.getObject(6, OffsetDateTime.class), rs.getObject(7, OffsetDateTime.class),
						rs.getObject(8, OffsetDateTime.class), staffNames.of(rs.getObject(9, UUID.class)),
						staffNames.of(rs.getObject(10, UUID.class)), rs.getObject(11, OffsetDateTime.class)),
				jobId);
		if (s.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job.");
		}
		return s.get(0);
	}

	/**
	 * For the control room: calls for help not yet seen, and crews holding short, on jobs
	 * still out.
	 */
	public List<Scene> alerts() {
		return jdbc
			.queryForList(
					"""
							SELECT s.job_id FROM job_scene s JOIN ambulance_job j ON j.id = s.job_id
							WHERE j.status IN ('DISPATCHED', 'ON_SCENE', 'TRANSPORTING') AND (s.holding OR (s.sos_at IS NOT NULL AND s.sos_seen_at IS NULL))
							ORDER BY s.sos_at DESC NULLS LAST, s.held_at
							""",
					UUID.class)
			.stream()
			.map(this::scene)
			.toList();
	}

	@Transactional
	public Scene sosSeen(UUID jobId, UUID nurse) {
		if (jdbc.update(
				"UPDATE job_scene SET sos_seen_by = ?, sos_seen_at = ? WHERE job_id = ? AND sos_at IS NOT NULL AND sos_seen_at IS NULL",
				nurse, OffsetDateTime.now(clock), jobId) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "There is no call for help to answer on this job.");
		}
		event(jobId, nurse, "NOTE", staffNames.of(nurse) + " answered the call for help");
		return scene(jobId);
	}

	// ---- Where the van can go
	// ------------------------------------------------------------

	public Destinations destinations() {
		List<WardBeds> beds = jdbc.query("""
				SELECT w.name, count(b.id) FILTER (WHERE b.state = 'FREE'), count(b.id)
				FROM ward w LEFT JOIN bed b ON b.ward_id = w.id GROUP BY w.id, w.name, w.position ORDER BY w.position
				""", (rs, i) -> new WardBeds(rs.getString(1), rs.getInt(2), rs.getInt(3)));
		return new Destinations("This hospital", beds, hospitals(true));
	}

	public List<Hospital> hospitals(boolean activeOnly) {
		return jdbc.query(
				"SELECT id, name, phone, offers, note, active FROM receiving_hospital"
						+ (activeOnly ? " WHERE active" : "") + " ORDER BY position, name",
				(rs, i) -> new Hospital(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4),
						rs.getString(5), rs.getBoolean(6)));
	}

	@Transactional
	public Hospital addHospital(NewHospital in) {
		if (jdbc.queryForObject("SELECT count(*) FROM receiving_hospital WHERE lower(name) = lower(?)", Integer.class,
				in.name().trim()) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "That hospital is already on the list.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update("""
				INSERT INTO receiving_hospital (id, name, phone, offers, note, active, position)
				VALUES (?, ?, ?, ?, ?, ?, (SELECT coalesce(max(position), 0) + 1 FROM receiving_hospital))
				""", id, in.name().trim(), blank(in.phone()), in.offers().trim(), blank(in.note()), in.active());
		return hospital(id);
	}

	@Transactional
	public Hospital changeHospital(UUID id, NewHospital in) {
		if (jdbc.update(
				"UPDATE receiving_hospital SET name = ?, phone = ?, offers = ?, note = ?, active = ? WHERE id = ?",
				in.name().trim(), blank(in.phone()), in.offers().trim(), blank(in.note()), in.active(), id) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that hospital.");
		}
		return hospital(id);
	}

	// ---- Looking back
	// ----------------------------------------------------------------------

	@Transactional
	public LookBack onset(UUID jobId, OffsetDateTime at, UUID by) {
		OffsetDateTime created = jdbc
			.queryForList("SELECT created_at FROM ambulance_job WHERE id = ?", OffsetDateTime.class, jobId)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job."));
		if (at.isAfter(created)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Symptoms started before the call, not after.");
		}
		if (Duration.between(at, created).toDays() > 7) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is more than a week before the call.");
		}
		jdbc.update("UPDATE ambulance_job SET symptoms_started_at = ? WHERE id = ?", at, jobId);
		event(jobId, by, "NOTE",
				"Symptoms started about " + at.atZoneSameInstant(com.hospitalManagement.demo.config.ClockConfig.LAGOS)
					.toLocalTime()
					.withSecond(0)
					.withNano(0));
		return lookBack(jobId);
	}

	public LookBack lookBack(UUID jobId) {
		List<LookBack> found = jdbc.query(
				"""
						SELECT reference, complaint, destination, symptoms_started_at, created_at, dispatched_at, on_scene_at, transporting_at,
						    at_hospital_at, closed_at
						FROM ambulance_job WHERE id = ?
						""",
				(rs, i) -> {
					// onset, call, van out, on scene, on the way, at the door, handed
					// over
					OffsetDateTime[] t = new OffsetDateTime[7];
					for (int k = 0; k < 7; k++) {
						t[k] = rs.getObject(4 + k, OffsetDateTime.class);
					}
					String[][] defs = { { "WAITED", "Before the call" }, { "TO_VAN_OUT", "Call to van out" },
							{ "TO_SCENE", "Van to the person" }, { "ON_SCENE", "On scene" },
							{ "TO_HOSPITAL", "On the way in" }, { "HANDOVER", "At the door to handed over" } };
					List<Leg> legs = new ArrayList<>();
					for (int k = 0; k < 6; k++) {
						OffsetDateTime from = t[k], to = t[k + 1];
						legs.add(new Leg(defs[k][0], defs[k][1], from, to,
								from == null || to == null ? null : (int) Duration.between(from, to).toMinutes()));
					}
					OffsetDateTime first = t[0] != null ? t[0] : t[1];
					OffsetDateTime last = t[6] != null ? t[6] : t[5];
					Integer total = first == null || last == null ? null
							: (int) Duration.between(first, last).toMinutes();
					List<Lesson> lessons = lessons(jobId);
					return new LookBack(jobId, rs.getString(1), rs.getString(2), rs.getString(3), legs, total,
							lessons.stream().filter(l -> "LOST".equals(l.kind())).toList(),
							lessons.stream().filter(l -> "RIGHT".equals(l.kind())).toList());
				}, jobId);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job.");
		}
		return found.get(0);
	}

	@Transactional
	public LookBack addLesson(UUID jobId, NewLesson in, UUID by) {
		lookBack(jobId);
		if (in.kind() == LessonKind.RIGHT && in.minutes() != null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minutes are only for what cost time.");
		}
		jdbc.update(
				"""
						INSERT INTO job_lesson (id, job_id, kind, minutes, what, action, written_by, written_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
						""",
				UUID.randomUUID(), jobId, in.kind().name(), in.minutes(), in.what().trim(), blank(in.action()), by,
				OffsetDateTime.now(clock));
		return lookBack(jobId);
	}

	@Transactional
	public LookBack lessonDone(UUID lessonId, UUID by) {
		List<UUID> job = jdbc.queryForList("SELECT job_id FROM job_lesson WHERE id = ?", UUID.class, lessonId);
		if (job.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that note.");
		}
		if (jdbc.update(
				"UPDATE job_lesson SET done_by = ?, done_at = ? WHERE id = ? AND action IS NOT NULL AND done_at IS NULL",
				by, OffsetDateTime.now(clock), lessonId) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This note has no step to do, or it is already done.");
		}
		return lookBack(job.get(0));
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private UUID crewJob(UUID crewId) {
		List<UUID> j = jdbc.queryForList("""
				SELECT j.id FROM ambulance_job j JOIN ambulance_crew c ON c.ambulance_id = j.ambulance_id
				WHERE c.staff_id = ? AND j.status IN ('DISPATCHED', 'ON_SCENE', 'TRANSPORTING')
				""", UUID.class, crewId);
		if (j.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Your van has no job out right now.");
		}
		return j.get(0);
	}

	private List<Lesson> lessons(UUID jobId) {
		return jdbc.query("""
				SELECT id, kind, minutes, what, action, done_by, done_at, written_by, written_at FROM job_lesson
				WHERE job_id = ? ORDER BY minutes DESC NULLS LAST, written_at
				""",
				(rs, i) -> new Lesson(rs.getObject(1, UUID.class), rs.getString(2), (Integer) rs.getObject(3),
						rs.getString(4), rs.getString(5), staffNames.of(rs.getObject(6, UUID.class)),
						rs.getObject(7, OffsetDateTime.class), staffNames.of(rs.getObject(8, UUID.class)),
						rs.getObject(9, OffsetDateTime.class)),
				jobId);
	}

	private Hospital hospital(UUID id) {
		return hospitals(false).stream().filter(h -> h.id().equals(id)).findFirst().orElseThrow();
	}

	private void event(UUID jobId, UUID by, String kind, String text) {
		jdbc.update("INSERT INTO ambulance_job_event (job_id, at, by_staff, kind, text) VALUES (?, ?, ?, ?, ?)", jobId,
				OffsetDateTime.now(clock), by, kind, text.length() > 300 ? text.substring(0, 300) : text);
	}

	private static String blank(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
