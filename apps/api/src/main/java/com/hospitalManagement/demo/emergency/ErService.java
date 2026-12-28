package com.hospitalManagement.demo.emergency;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.News2;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;
import com.hospitalManagement.demo.visits.VitalSigns;
import com.hospitalManagement.demo.visits.VitalSignsRepository;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * The emergency department: who is in which bay, each person's timeline and readings, and
 * what happened in the end. The colour is always the nurse's pick. Nothing here asks
 * about money: emergency care is never held for payment.
 */
@Service
public class ErService {

	public enum Colour {

		RED, AMBER, GREEN

	}

	public enum ArrivedBy {

		WALKED_IN, FAMILY, TAXI, AMBULANCE, POLICE, PARTNER

	}

	public enum Outcome {

		THEATRE, ADMITTED, HOME, REFERRED, DIED, LEFT

	}

	public record NewCase(UUID patientId, @Size(max = 120) String description,
			@NotBlank @Size(max = 300) String complaint, @NotNull ArrivedBy arrivedBy, @NotNull Colour colour,
			boolean weaponWound, String bay, UUID ambulanceJobId) {
	}

	public record Event(OffsetDateTime at, String by, String text) {
	}

	public record Reading(UUID id, OffsetDateTime at, Integer systolic, Integer diastolic, Integer pulse,
			java.math.BigDecimal temperature, Integer spo2, Integer respRate, Boolean onOxygen, String consciousness,
			String recordedBy, News2.Result news2) {
	}

	public record CaseView(UUID id, String reference, PatientSummary patient, String description, String complaint,
			String arrivedBy, String colour, boolean weaponWound, String bay, UUID ambulanceJobId, String status,
			String outcome, String outcomeNote, OffsetDateTime arrivedAt, int minutesIn, String startedBy,
			String seenBy, OffsetDateTime seenAt, String closedBy, OffsetDateTime closedAt, List<Reading> readings,
			List<Event> events, List<PagingService.PageView> pages) {
	}

	public record CaseLine(UUID id, String reference, String who, String complaint, String colour, String bay,
			int minutesIn, boolean seen, Integer lastNews2) {
	}

	public record BayLine(String code, String label, CaseLine occupant) {
	}

	public record Incoming(String kind, UUID id, String from, String what, int people, int reds, int ambers, int greens,
			OffsetDateTime expectedAt, boolean seen) {
	}

	public record Board(List<BayLine> bays, List<CaseLine> waiting, List<Incoming> incoming) {
	}

	private final JdbcTemplate jdbc;

	private final PatientRepository patients;

	private final PatientSummaries summaries;

	private final VitalSignsRepository vitals;

	private final StaffNames staffNames;

	private final PagingService paging;

	private final Clock clock;

	public ErService(JdbcTemplate jdbc, PatientRepository patients, PatientSummaries summaries,
			VitalSignsRepository vitals, StaffNames staffNames, PagingService paging, Clock clock) {
		this.jdbc = jdbc;
		this.patients = patients;
		this.summaries = summaries;
		this.vitals = vitals;
		this.staffNames = staffNames;
		this.paging = paging;
		this.clock = clock;
	}

	// ---- The board
	// -----------------------------------------------------------------------

	public Board board() {
		List<CaseLine> open = lines(
				"WHERE c.status = 'OPEN' ORDER BY CASE c.colour WHEN 'RED' THEN 0 WHEN 'AMBER' THEN 1 ELSE 2 END, c.arrived_at");
		List<BayLine> bays = jdbc.query("SELECT code, label FROM er_bay ORDER BY position", (rs, i) -> {
			String code = rs.getString(1);
			return new BayLine(code, rs.getString(2),
					open.stream().filter(c -> code.equals(c.bay())).findFirst().orElse(null));
		});
		List<CaseLine> waiting = open.stream().filter(c -> c.bay() == null).toList();
		OffsetDateTime now = OffsetDateTime.now(clock);
		List<Incoming> incoming = new ArrayList<>();
		jdbc.query("""
				SELECT n.id, p.name, n.what, n.reds, n.ambers, n.greens, n.sent_at, n.eta_minutes, n.seen_at
				FROM partner_notice n JOIN er_partner p ON p.id = n.partner_id
				WHERE n.sent_at >= ? ORDER BY n.sent_at DESC
				""", rs -> {
			int r = rs.getInt(4), a = rs.getInt(5), g = rs.getInt(6);
			incoming.add(new Incoming("PARTNER", rs.getObject(1, UUID.class), rs.getString(2),
					PartnerService.whatWord(rs.getString(3)), r + a + g, r, a, g,
					rs.getObject(7, OffsetDateTime.class).plusMinutes(rs.getInt(8)), rs.getObject(9) != null));
		}, now.minusHours(3));
		jdbc.query("""
				SELECT j.id, a.call_sign, j.complaint, j.priority, j.transporting_at, j.dispatched_at
				FROM ambulance_job j JOIN ambulance a ON a.id = j.ambulance_id
				WHERE j.status IN ('DISPATCHED', 'ON_SCENE', 'TRANSPORTING') AND j.destination = 'This hospital'
				ORDER BY j.created_at
				""", rs -> {
			String p = rs.getString(4);
			incoming.add(new Incoming("AMBULANCE", rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), 1,
					"RED".equals(p) ? 1 : 0, "AMBER".equals(p) ? 1 : 0, "GREEN".equals(p) ? 1 : 0, null, true));
		});
		return new Board(bays, waiting, incoming);
	}

	// ---- One case
	// ------------------------------------------------------------------------

	@Transactional
	public CaseView start(NewCase in, UUID nurse) {
		String description = blank(in.description());
		if (in.patientId() == null && description == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Pick the patient, or say who they are, like \"Unknown man, about 30\".");
		}
		if (in.patientId() != null && !patients.existsById(in.patientId())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that patient.");
		}
		if (in.ambulanceJobId() != null && jdbc.queryForObject("SELECT count(*) FROM ambulance_job WHERE id = ?",
				Integer.class, in.ambulanceJobId()) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that ambulance job.");
		}
		String bay = bay(in.bay());
		UUID id = UUID.randomUUID();
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update(
				"""
						INSERT INTO er_case (id, patient_id, description, complaint, arrived_by, colour, weapon_wound, bay, ambulance_job_id,
						    status, arrived_at, started_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)
						""",
				id, in.patientId(), description, in.complaint().trim(), in.arrivedBy().name(), in.colour().name(),
				in.weaponWound(), bay, in.ambulanceJobId(), now, nurse);
		event(id, nurse, staffNames.of(nurse) + ": " + in.colour().name() + (bay == null ? "" : ", " + bayLabel(bay)));
		if (in.weaponWound()) {
			event(id, nurse, "Gunshot or knife wound. Treat now; the police are told after.");
		}
		return view(id);
	}

	public CaseView view(UUID id) {
		List<CaseView> found = jdbc.query(
				"""
						SELECT c.id, c.reference, c.patient_id, c.description, c.complaint, c.arrived_by, c.colour, c.weapon_wound, b.label,
						    c.ambulance_job_id, c.status, c.outcome, c.outcome_note, c.arrived_at, c.started_by, c.seen_by, c.seen_at,
						    c.closed_by, c.closed_at, c.bay
						FROM er_case c LEFT JOIN er_bay b ON b.code = c.bay WHERE c.id = ?
						""",
				(rs, i) -> {
					UUID patientId = rs.getObject(3, UUID.class);
					PatientSummary p = patientId == null ? null
							: patients.findById(patientId).map(summaries::of).orElse(null);
					OffsetDateTime arrived = rs.getObject(14, OffsetDateTime.class);
					OffsetDateTime closed = rs.getObject(19, OffsetDateTime.class);
					int minutes = (int) Duration.between(arrived, closed == null ? OffsetDateTime.now(clock) : closed)
						.toMinutes();
					return new CaseView(id, rs.getString(2), p, rs.getString(4), rs.getString(5), rs.getString(6),
							rs.getString(7), rs.getBoolean(8), rs.getString(9), rs.getObject(10, UUID.class),
							rs.getString(11), rs.getString(12), rs.getString(13), arrived, minutes,
							staffNames.of(rs.getObject(15, UUID.class)), staffNames.of(rs.getObject(16, UUID.class)),
							rs.getObject(17, OffsetDateTime.class), staffNames.of(rs.getObject(18, UUID.class)), closed,
							readings(id, p == null ? null : p.age()), events(id), paging.forCase(id));
				}, id);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that emergency.");
		}
		return found.get(0);
	}

	@Transactional
	public CaseView colour(UUID id, Colour colour, UUID by) {
		open(id);
		String was = jdbc.queryForObject("SELECT colour FROM er_case WHERE id = ?", String.class, id);
		if (!colour.name().equals(was)) {
			jdbc.update("UPDATE er_case SET colour = ? WHERE id = ?", colour.name(), id);
			event(id, by, staffNames.of(by) + ": " + was + " to " + colour.name());
		}
		return view(id);
	}

	@Transactional
	public CaseView moveTo(UUID id, String bayCode, UUID by) {
		open(id);
		String bay = bay(bayCode);
		jdbc.update("UPDATE er_case SET bay = ? WHERE id = ?", bay, id);
		event(id, by, bay == null ? "Out of the bay, waiting" : "Moved to " + bayLabel(bay));
		return view(id);
	}

	@Transactional
	public CaseView note(UUID id, String text, UUID by) {
		open(id);
		event(id, by, staffNames.of(by) + ": " + text.trim());
		return view(id);
	}

	/** The doctor is with them now. */
	@Transactional
	public CaseView seen(UUID id, UUID doctor) {
		open(id);
		if (jdbc.update("UPDATE er_case SET seen_by = ?, seen_at = ? WHERE id = ? AND seen_at IS NULL", doctor,
				OffsetDateTime.now(clock), id) == 1) {
			event(id, doctor, staffNames.of(doctor) + " is with them");
		}
		return view(id);
	}

	@Transactional
	public CaseView recordReading(UUID id, VisitViews.NewReading r, UUID by) {
		open(id);
		if (r.systolic() != null && r.diastolic() != null && r.diastolic() >= r.systolic()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"The lower blood pressure number should be smaller than the top one.");
		}
		VitalSigns s = new VitalSigns();
		s.setErCaseId(id);
		s.setPatientId(jdbc.queryForObject("SELECT patient_id FROM er_case WHERE id = ?", UUID.class, id));
		s.setSystolic(r.systolic());
		s.setDiastolic(r.diastolic());
		s.setPulse(r.pulse());
		s.setTemperature(r.temperature());
		s.setSpo2(r.spo2());
		s.setRespRate(r.respRate());
		s.setOnOxygen(r.onOxygen());
		s.setConsciousness(r.consciousness());
		s.setWeightKg(r.weightKg());
		s.setNote(blank(r.note()));
		s.setSent(true);
		s.setRecordedBy(by);
		s.setRecordedAt(OffsetDateTime.now(clock));
		vitals.saveAndFlush(s);
		return view(id);
	}

	/**
	 * Links the real record to someone who came in unknown; their readings move with it.
	 */
	@Transactional
	public CaseView link(UUID id, UUID patientId, UUID by) {
		if (!patients.existsById(patientId)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that patient.");
		}
		if (patientOf(id) != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This emergency already has a patient record.");
		}
		jdbc.update("UPDATE er_case SET patient_id = ? WHERE id = ?", patientId, id);
		jdbc.update("UPDATE vital_signs SET patient_id = ? WHERE er_case_id = ?", patientId, id);
		// If they died before their record was found, the death moves to the record too.
		if (jdbc.update("UPDATE death_record SET patient_id = ? WHERE er_case_id = ?", patientId, id) > 0) {
			jdbc.update(
					"UPDATE patients SET died_at = (SELECT died_at FROM death_record WHERE er_case_id = ?) WHERE id = ?",
					id, patientId);
		}
		event(id, by, "Record linked by " + staffNames.of(by));
		return view(id);
	}

	@Transactional
	public CaseView close(UUID id, Outcome outcome, String note, UUID by) {
		open(id);
		jdbc.update(
				"""
						UPDATE er_case SET status = 'CLOSED', outcome = ?, outcome_note = ?, bay = NULL, closed_by = ?, closed_at = ? WHERE id = ?
						""",
				outcome.name(), blank(note), by, OffsetDateTime.now(clock), id);
		paging.closeForCase(id);
		event(id, by, staffNames.of(by) + ": " + OUTCOME_WORD.get(outcome));
		return view(id);
	}

	public UUID patientOf(UUID id) {
		List<UUID> p = jdbc.queryForList("SELECT patient_id FROM er_case WHERE id = ?", UUID.class, id);
		if (p.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that emergency.");
		}
		return p.get(0);
	}

	private static final Map<Outcome, String> OUTCOME_WORD = Map.of(Outcome.THEATRE, "to theatre", Outcome.ADMITTED,
			"admitted to a ward", Outcome.HOME, "sent home", Outcome.REFERRED, "referred to another hospital",
			Outcome.DIED, "died", Outcome.LEFT, "left before treatment finished");

	// ---- Helpers
	// -------------------------------------------------------------------------

	void event(UUID caseId, UUID by, String text) {
		jdbc.update("INSERT INTO er_case_event (case_id, at, by_user, text) VALUES (?, ?, ?, ?)", caseId,
				OffsetDateTime.now(clock), by, text.length() > 300 ? text.substring(0, 300) : text);
	}

	private void open(UUID id) {
		List<String> s = jdbc.queryForList("SELECT status FROM er_case WHERE id = ?", String.class, id);
		if (s.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that emergency.");
		}
		if (!"OPEN".equals(s.get(0))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This emergency is closed.");
		}
	}

	/** Checks the bay exists and is free. Null means no bay. */
	private String bay(String code) {
		if (code == null || code.isBlank()) {
			return null;
		}
		String c = code.trim().toUpperCase();
		if (jdbc.queryForObject("SELECT count(*) FROM er_bay WHERE code = ?", Integer.class, c) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "There is no such bay.");
		}
		if (jdbc.queryForObject("SELECT count(*) FROM er_case WHERE bay = ? AND status = 'OPEN'", Integer.class,
				c) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, bayLabel(c) + " has someone in it.");
		}
		return c;
	}

	private String bayLabel(String code) {
		return jdbc.queryForObject("SELECT label FROM er_bay WHERE code = ?", String.class, code);
	}

	private List<CaseLine> lines(String where) {
		List<Object[]> rows = jdbc.query(
				"""
						SELECT c.id, c.reference, c.patient_id, c.description, c.complaint, c.colour, c.bay, c.arrived_at, c.seen_at
						FROM er_case c
						"""
						+ where,
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class),
						rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7),
						rs.getObject(8, OffsetDateTime.class), rs.getObject(9) != null });
		var people = summaries
			.of(patients.findAllById(rows.stream().map(r -> (UUID) r[2]).filter(x -> x != null).toList()));
		OffsetDateTime now = OffsetDateTime.now(clock);
		return rows.stream().map(r -> {
			PatientSummary p = r[2] == null ? null : people.get((UUID) r[2]);
			List<UUID> last = jdbc.queryForList(
					"SELECT id FROM vital_signs WHERE er_case_id = ? ORDER BY recorded_at DESC LIMIT 1", UUID.class,
					r[0]);
			Integer score = last.isEmpty() ? null
					: News2.score(vitals.findById(last.get(0)).orElseThrow(), p == null ? null : p.age()).score();
			return new CaseLine((UUID) r[0], (String) r[1], p != null ? p.name() : (String) r[3], (String) r[4],
					(String) r[5], (String) r[6], (int) Duration.between((OffsetDateTime) r[7], now).toMinutes(),
					(boolean) r[8], score);
		}).toList();
	}

	private List<Reading> readings(UUID caseId, Integer age) {
		List<UUID> ids = jdbc.queryForList("SELECT id FROM vital_signs WHERE er_case_id = ? ORDER BY recorded_at DESC",
				UUID.class, caseId);
		return vitals.findAllById(ids)
			.stream()
			.sorted((a, b) -> b.getRecordedAt().compareTo(a.getRecordedAt()))
			.map(v -> new Reading(v.getId(), v.getRecordedAt(), v.getSystolic(), v.getDiastolic(), v.getPulse(),
					v.getTemperature(), v.getSpo2(), v.getRespRate(), v.getOnOxygen(),
					v.getConsciousness() == null ? null : v.getConsciousness().name(), staffNames.of(v.getRecordedBy()),
					News2.score(v, age)))
			.toList();
	}

	private List<Event> events(UUID caseId) {
		return jdbc.query("SELECT at, by_user, text FROM er_case_event WHERE case_id = ? ORDER BY at, id",
				(rs, i) -> new Event(rs.getObject(1, OffsetDateTime.class), staffNames.of(rs.getObject(2, UUID.class)),
						rs.getString(3)),
				caseId);
	}

	private static String blank(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
