package com.hospitalManagement.demo.ambulance;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.PatientSummaries;

/**
 * Emergency ambulance jobs. The control-room nurse takes the call, sets how urgent it is
 * and sends a van; the crew moves the job along from their phone and writes the handover;
 * a nurse or doctor at the door accepts it.
 *
 * Nothing here asks for money, and no step waits for one.
 */
@Service
public class AmbulanceService {

	private static final Set<AmbulanceJob.Status> LIVE = EnumSet.of(AmbulanceJob.Status.NEW,
			AmbulanceJob.Status.DISPATCHED, AmbulanceJob.Status.ON_SCENE, AmbulanceJob.Status.TRANSPORTING,
			AmbulanceJob.Status.AT_HOSPITAL);

	private static final Set<AmbulanceJob.Status> VAN_OUT = EnumSet.of(AmbulanceJob.Status.DISPATCHED,
			AmbulanceJob.Status.ON_SCENE, AmbulanceJob.Status.TRANSPORTING, AmbulanceJob.Status.AT_HOSPITAL);

	private static final Set<AmbulanceJob.Status> ENDED = EnumSet.of(AmbulanceJob.Status.CLOSED,
			AmbulanceJob.Status.CANCELLED, AmbulanceJob.Status.PASSED_ON);

	private final AmbulanceRepository vans;

	private final AmbulanceJobRepository jobs;

	private final PatientRepository patients;

	private final PatientSummaries summaries;

	private final StaffNames staffNames;

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public AmbulanceService(AmbulanceRepository vans, AmbulanceJobRepository jobs, PatientRepository patients,
			PatientSummaries summaries, StaffNames staffNames, JdbcTemplate jdbc, Clock clock) {
		this.vans = vans;
		this.jobs = jobs;
		this.patients = patients;
		this.summaries = summaries;
		this.staffNames = staffNames;
		this.jdbc = jdbc;
		this.clock = clock;
	}

	// ---- The control room
	// ----------------------------------------------------------------------

	/**
	 * Every van, every live job (most urgent first), and what ended in the last 12 hours.
	 */
	@Transactional(readOnly = true)
	public AmbulanceViews.Board board() {
		List<AmbulanceJob> live = new ArrayList<>(jobs.findByStatusInOrderByCreatedAt(LIVE));
		live.sort(Comparator
			.comparing((AmbulanceJob j) -> j.getStatus() != AmbulanceJob.Status.NEW || j.getPriority() != null)
			.thenComparing(j -> j.getPriority() == null ? 0 : j.getPriority().ordinal())
			.thenComparing(AmbulanceJob::getCreatedAt));
		List<AmbulanceJob> recent = jobs.findByStatusInAndClosedAtAfterOrderByClosedAtDesc(ENDED,
				now().minus(Duration.ofHours(12)));
		return new AmbulanceViews.Board(vans(), live.stream().map(j -> view(j, false)).toList(),
				recent.stream().map(j -> view(j, false)).toList());
	}

	@Transactional(readOnly = true)
	public AmbulanceViews.Job job(UUID id) {
		return view(find(id), true);
	}

	@Transactional
	public AmbulanceViews.Job newCall(AmbulanceViews.NewCall in, UUID nurse) {
		AmbulanceJob j = new AmbulanceJob();
		j.setSource(AmbulanceJob.Source.CALL);
		j.setPriority(in.priority());
		j.setStatus(AmbulanceJob.Status.NEW);
		j.setComplaint(in.complaint().trim());
		if (in.patientId() != null) {
			patient(in.patientId());
			j.setPatientId(in.patientId());
		}
		j.setPatientDescription(blankToNull(in.patientDescription()));
		j.setCallerName(blankToNull(in.callerName()));
		j.setCallerPhone(blankToNull(in.callerPhone()));
		j.setLocationText(in.locationText().trim());
		j.setLatitude(in.latitude());
		j.setLongitude(in.longitude());
		j.setDestination("This hospital");
		j.setTakenBy(nurse);
		j.setCreatedAt(now());
		jobs.saveAndFlush(j);
		event(j, nurse, "STATUS", "Call taken · " + in.priority().name().toLowerCase());
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Job triage(UUID id, AmbulanceJob.Priority priority, UUID nurse) {
		AmbulanceJob j = locked(id);
		requireLive(j);
		j.setPriority(priority);
		if (j.getTakenBy() == null) {
			j.setTakenBy(nurse);
		}
		event(j, nurse, "NOTE", "Priority set to " + priority.name().toLowerCase());
		return view(j, true);
	}

	/** Sends a free van. Both rows are locked, so a van is never sent to two jobs. */
	@Transactional
	public AmbulanceViews.Job dispatch(UUID id, UUID ambulanceId, UUID nurse) {
		AmbulanceJob j = locked(id);
		if (j.getStatus() != AmbulanceJob.Status.NEW) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "A van is already on this job, or it has ended.");
		}
		if (j.getPriority() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Set how urgent it is first, then send a van.");
		}
		Ambulance van = vans.findWithLockById(ambulanceId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that van."));
		if (van.getState() != Ambulance.State.AVAILABLE) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					van.getCallSign() + " is not free right now. Choose another van.");
		}
		if (crewNames(van.getId()).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					van.getCallSign() + " has no crew in it. Choose a van with crew.");
		}
		van.setState(Ambulance.State.ON_JOB);
		j.setAmbulanceId(van.getId());
		j.setStatus(AmbulanceJob.Status.DISPATCHED);
		j.setDispatchedAt(now());
		if (j.getTakenBy() == null) {
			j.setTakenBy(nurse);
		}
		try {
			jobs.saveAndFlush(j);
		}
		catch (DataIntegrityViolationException e) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					van.getCallSign() + " was just sent to another job. Choose another van.");
		}
		event(j, nurse, "STATUS", van.getCallSign() + " sent");
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Job destination(UUID id, String destination, UUID by) {
		AmbulanceJob j = locked(id);
		requireLive(j);
		j.setDestination(destination.trim());
		event(j, by, "NOTE", "Going to " + destination.trim());
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Job note(UUID id, String text, UUID by) {
		AmbulanceJob j = find(id);
		event(j, by, "NOTE", text.trim());
		return view(j, true);
	}

	/** The caller says they no longer need it, or it was not real. Frees the van. */
	@Transactional
	public AmbulanceViews.Job stop(UUID id, boolean passedOn, String reason, UUID nurse) {
		AmbulanceJob j = locked(id);
		if (!j.getStatus().live() || j.getStatus() == AmbulanceJob.Status.AT_HOSPITAL) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, j.getStatus() == AmbulanceJob.Status.AT_HOSPITAL
					? "The patient is at the door. Accept the handover instead." : "This job has already ended.");
		}
		freeVan(j, Ambulance.State.AVAILABLE);
		j.setStatus(passedOn ? AmbulanceJob.Status.PASSED_ON : AmbulanceJob.Status.CANCELLED);
		j.setClosedAt(now());
		j.setCloseReason(reason.trim());
		event(j, nurse, "STATUS", (passedOn ? "Passed on: " : "Cancelled: ") + reason.trim());
		return view(j, true);
	}

	/**
	 * At the door: a nurse or doctor accepts the handover. The van goes to be cleaned.
	 */
	@Transactional
	public AmbulanceViews.Job accept(UUID id, UUID by) {
		AmbulanceJob j = locked(id);
		if (j.getStatus() != AmbulanceJob.Status.AT_HOSPITAL) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The crew has not handed over yet.");
		}
		freeVan(j, Ambulance.State.CLEANING);
		j.setStatus(AmbulanceJob.Status.CLOSED);
		j.setClosedAt(now());
		j.setAcceptedBy(by);
		event(j, by, "STATUS", "Handover accepted");
		// The fee is worked out afterwards (AmbulanceFees), so the door is never held up.
		jdbc.update("UPDATE ambulance_job SET fee_state = 'PENDING' WHERE id = ? AND fee_state IS NULL", j.getId());
		return view(j, true);
	}

	// ---- The fleet
	// -----------------------------------------------------------------------------

	@Transactional
	public AmbulanceViews.Van setVanState(UUID id, Ambulance.State state, String note) {
		Ambulance van = vans.findWithLockById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that van."));
		if (state == Ambulance.State.ON_JOB || van.getState() == Ambulance.State.ON_JOB) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"A van goes on and off a job only through the control room.");
		}
		van.setState(state);
		van.setNote(state == Ambulance.State.AVAILABLE ? null : blankToNull(note));
		return vans().stream().filter(v -> v.id().equals(id)).findFirst().orElseThrow();
	}

	// ---- The crew phone
	// ------------------------------------------------------------------------

	@Transactional(readOnly = true)
	public AmbulanceViews.Crew crew(UUID staffId) {
		Ambulance van = vanOf(staffId);
		AmbulanceViews.Van v = vans().stream().filter(x -> x.id().equals(van.getId())).findFirst().orElseThrow();
		return new AmbulanceViews.Crew(v,
				jobs.findFirstByAmbulanceIdAndStatusIn(van.getId(), VAN_OUT).map(j -> view(j, true)).orElse(null));
	}

	/** Moves the crew's job one step: on scene, then on the way in. */
	@Transactional
	public AmbulanceViews.Job advance(UUID staffId, AmbulanceJob.Status to) {
		AmbulanceJob j = crewJob(staffId);
		AmbulanceJob.Status from = to == AmbulanceJob.Status.ON_SCENE ? AmbulanceJob.Status.DISPATCHED
				: to == AmbulanceJob.Status.TRANSPORTING ? AmbulanceJob.Status.ON_SCENE : null;
		if (from == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is not a step the crew takes.");
		}
		if (j.getStatus() != from) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This job has already moved on.");
		}
		j.setStatus(to);
		if (to == AmbulanceJob.Status.ON_SCENE) {
			j.setOnSceneAt(now());
		}
		else {
			j.setTransportingAt(now());
		}
		event(j, staffId, "STATUS", to == AmbulanceJob.Status.ON_SCENE ? "On scene" : "On the way to "
				+ ("This hospital".equals(j.getDestination()) ? "the hospital" : j.getDestination()));
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Job action(UUID staffId, String text) {
		AmbulanceJob j = crewJob(staffId);
		event(j, staffId, "ACTION", text.trim());
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Job vitals(UUID staffId, AmbulanceViews.Vitals in) {
		AmbulanceJob j = crewJob(staffId);
		List<String> parts = new ArrayList<>();
		if (in.pulse() != null) {
			parts.add("pulse " + in.pulse());
		}
		if (in.bpSys() != null && in.bpDia() != null) {
			parts.add("BP " + in.bpSys() + "/" + in.bpDia());
		}
		if (in.spo2() != null) {
			parts.add("oxygen " + in.spo2() + "%");
		}
		if (in.respRate() != null) {
			parts.add("breaths " + in.respRate());
		}
		if (parts.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write at least one reading.");
		}
		if ((in.bpSys() == null) != (in.bpDia() == null)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Blood pressure needs both numbers.");
		}
		jdbc.update(
				"INSERT INTO ambulance_job_event (job_id, at, by_staff, kind, text, pulse, bp_sys, bp_dia, spo2, resp_rate)"
						+ " VALUES (?, ?, ?, 'VITALS', ?, ?, ?, ?, ?, ?)",
				j.getId(), now(), staffId, String.join(" · ", parts), in.pulse(), in.bpSys(), in.bpDia(), in.spo2(),
				in.respRate());
		return view(j, true);
	}

	/**
	 * The crew reads out the handover at the door. The job waits there for a nurse or
	 * doctor.
	 */
	@Transactional
	public AmbulanceViews.Job handover(UUID staffId, AmbulanceViews.NewHandover in) {
		AmbulanceJob j = crewJob(staffId);
		if (j.getStatus() != AmbulanceJob.Status.TRANSPORTING) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Hand over once you are on the way in.");
		}
		j.setHandoverMechanism(in.mechanism().trim());
		j.setHandoverInjuries(in.injuries().trim());
		j.setHandoverSigns(in.signs().trim());
		j.setHandoverTreatment(in.treatment().trim());
		j.setStatus(AmbulanceJob.Status.AT_HOSPITAL);
		j.setAtHospitalAt(now());
		event(j, staffId, "STATUS", "At the door · handover ready");
		return view(j, true);
	}

	@Transactional
	public AmbulanceViews.Van vanReady(UUID staffId) {
		Ambulance van = vans.findWithLockById(vanOf(staffId).getId()).orElseThrow();
		if (van.getState() != Ambulance.State.CLEANING) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The van is not waiting to be cleaned.");
		}
		van.setState(Ambulance.State.AVAILABLE);
		van.setNote(null);
		return vans().stream().filter(v -> v.id().equals(van.getId())).findFirst().orElseThrow();
	}

	// ---- The patient app
	// -----------------------------------------------------------------------

	/**
	 * A patient asks for an ambulance. Asking again while one is open returns the same
	 * job, so a frightened double tap never sends two vans. A nurse calls back and sets
	 * how urgent it is.
	 */
	@Transactional
	public AmbulanceViews.PatientTrip request(UUID patientId, AmbulanceViews.NewRequest in) {
		Patient p = patient(patientId);
		Optional<AmbulanceJob> open = jobs.findFirstByPatientIdAndSourceAndStatusIn(patientId, AmbulanceJob.Source.APP,
				EnumSet.of(AmbulanceJob.Status.NEW, AmbulanceJob.Status.DISPATCHED, AmbulanceJob.Status.ON_SCENE,
						AmbulanceJob.Status.TRANSPORTING));
		if (open.isPresent()) {
			return trip(open.get());
		}
		AmbulanceJob j = new AmbulanceJob();
		j.setSource(AmbulanceJob.Source.APP);
		j.setStatus(AmbulanceJob.Status.NEW);
		j.setComplaint(in.complaint().trim());
		if (in.forSomeoneElse()) {
			j.setPatientDescription("Someone with " + p.getFirstName());
		}
		else {
			j.setPatientId(patientId);
		}
		j.setCallerName((p.getFirstName() + " " + (p.getLastName() == null ? "" : p.getLastName())).trim());
		j.setCallerPhone(blankToNull(in.phone()));
		j.setLocationText(in.locationText().trim());
		j.setLatitude(in.latitude());
		j.setLongitude(in.longitude());
		j.setDestination("This hospital");
		j.setCreatedAt(now());
		// Remember who asked, even when it is for someone else, so the app can follow it.
		j.setPatientId(patientId);
		try {
			jobs.saveAndFlush(j);
		}
		catch (DataIntegrityViolationException e) {
			// The same person tapped twice at once: give back the job the first tap made.
			return jobs.findFirstByPatientIdAndSourceAndStatusIn(patientId, AmbulanceJob.Source.APP, VAN_OUT_OR_NEW)
				.map(this::trip)
				.orElseThrow(() -> e);
		}
		event(j, null, "STATUS", "Asked for in the app" + (in.forSomeoneElse() ? ", for someone else" : ""));
		return trip(j);
	}

	private static final Set<AmbulanceJob.Status> VAN_OUT_OR_NEW = EnumSet.of(AmbulanceJob.Status.NEW,
			AmbulanceJob.Status.DISPATCHED, AmbulanceJob.Status.ON_SCENE, AmbulanceJob.Status.TRANSPORTING);

	/** The patient's latest request from the last 24 hours, or null. */
	@Transactional(readOnly = true)
	public AmbulanceViews.PatientTrip mine(UUID patientId) {
		return jobs
			.findFirstByPatientIdAndSourceAndCreatedAtAfterOrderByCreatedAtDesc(patientId, AmbulanceJob.Source.APP,
					now().minus(Duration.ofHours(24)))
			.map(this::trip)
			.orElse(null);
	}

	@Transactional(readOnly = true)
	public UUID patientOf(UUID jobId) {
		return find(jobId).getPatientId();
	}

	/** True if this crew member rides in the van on this job. */
	@Transactional(readOnly = true)
	public boolean onCrew(UUID staffId, UUID jobId) {
		UUID van = find(jobId).getAmbulanceId();
		return van != null && crewVan(staffId).map(van::equals).orElse(false);
	}

	// ---- Helpers
	// -------------------------------------------------------------------------------

	private List<AmbulanceViews.Van> vans() {
		Map<UUID, String> onJob = new java.util.HashMap<>();
		jobs.findByStatusInOrderByCreatedAt(VAN_OUT).forEach(j -> onJob.put(j.getAmbulanceId(), j.getReference()));
		return vans.findAllByOrderByPosition()
			.stream()
			.map(v -> new AmbulanceViews.Van(v.getId(), v.getCallSign(), v.getState(), v.getNote(),
					crewNames(v.getId()), onJob.get(v.getId())))
			.toList();
	}

	private List<String> crewNames(UUID vanId) {
		return jdbc.queryForList(
				"SELECT s.first_name || ' ' || s.last_name FROM ambulance_crew c JOIN staff s"
						+ " ON s.id = c.staff_id WHERE c.ambulance_id = ? AND s.active ORDER BY s.first_name",
				String.class, vanId);
	}

	private Optional<UUID> crewVan(UUID staffId) {
		return jdbc.queryForList("SELECT ambulance_id FROM ambulance_crew WHERE staff_id = ?", UUID.class, staffId)
			.stream()
			.findFirst();
	}

	private Ambulance vanOf(UUID staffId) {
		return crewVan(staffId).flatMap(vans::findById)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
					"You are not on a van's crew. Ask the admin to add you."));
	}

	private AmbulanceJob crewJob(UUID staffId) {
		Ambulance van = vanOf(staffId);
		AmbulanceJob j = jobs.findFirstByAmbulanceIdAndStatusIn(van.getId(), VAN_OUT)
			.orElseThrow(
					() -> new ResponseStatusException(HttpStatus.CONFLICT, van.getCallSign() + " has no job now."));
		return jobs.findWithLockById(j.getId()).orElseThrow();
	}

	private void freeVan(AmbulanceJob j, Ambulance.State to) {
		if (j.getAmbulanceId() != null) {
			vans.findWithLockById(j.getAmbulanceId()).ifPresent(v -> v.setState(to));
		}
	}

	private void event(AmbulanceJob j, UUID by, String kind, String text) {
		jdbc.update("INSERT INTO ambulance_job_event (job_id, at, by_staff, kind, text) VALUES (?, ?, ?, ?, ?)",
				j.getId(), now(), by, kind, text.length() > 300 ? text.substring(0, 300) : text);
	}

	private AmbulanceViews.Job view(AmbulanceJob j, boolean withEvents) {
		String name = null;
		String number = null;
		List<String> allergies = List.of();
		if (j.getPatientId() != null && j.getPatientDescription() == null) {
			Patient p = patients.findById(j.getPatientId()).orElse(null);
			if (p != null) {
				name = (p.getFirstName() + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
				number = p.getHospitalNumber();
				allergies = summaries.allergyNames(Set.of(p.getId())).getOrDefault(p.getId(), List.of());
			}
		}
		String van = j.getAmbulanceId() == null ? null
				: vans.findById(j.getAmbulanceId()).map(Ambulance::getCallSign).orElse(null);
		AmbulanceViews.Handover h = j.getHandoverMechanism() == null ? null : new AmbulanceViews.Handover(
				j.getHandoverMechanism(), j.getHandoverInjuries(), j.getHandoverSigns(), j.getHandoverTreatment());
		return new AmbulanceViews.Job(j.getId(), j.getReference(), j.getSource(), j.getPriority(), j.getStatus(),
				j.getComplaint(), j.getPatientId(), name, number, allergies, j.getPatientDescription(),
				j.getCallerName(), j.getCallerPhone(), j.getLocationText(), j.getLatitude(), j.getLongitude(),
				j.getDestination(), van, j.getAmbulanceId() == null ? List.of() : crewNames(j.getAmbulanceId()),
				j.getCreatedAt(), j.getDispatchedAt(), j.getOnSceneAt(), j.getTransportingAt(), j.getAtHospitalAt(),
				j.getClosedAt(), j.getCloseReason(), h, staffNames.of(j.getAcceptedBy()),
				withEvents ? events(j.getId()) : List.of());
	}

	private List<AmbulanceViews.Event> events(UUID jobId) {
		return jdbc.query(
				"SELECT id, at, by_staff, kind, text, pulse, bp_sys, bp_dia, spo2, resp_rate FROM ambulance_job_event"
						+ " WHERE job_id = ? ORDER BY id",
				(rs, n) -> new AmbulanceViews.Event(rs.getLong(1), rs.getObject(2, OffsetDateTime.class),
						staffNames.of(rs.getObject(3, UUID.class)), rs.getString(4), rs.getString(5),
						(Integer) rs.getObject(6), (Integer) rs.getObject(7), (Integer) rs.getObject(8),
						(Integer) rs.getObject(9), (Integer) rs.getObject(10)),
				jobId);
	}

	private AmbulanceViews.PatientTrip trip(AmbulanceJob j) {
		String van = j.getAmbulanceId() == null ? null
				: vans.findById(j.getAmbulanceId()).map(Ambulance::getCallSign).orElse(null);
		List<String> crew = j.getAmbulanceId() == null ? List.of()
				: crewNames(j.getAmbulanceId()).stream().map(n -> n.split(" ")[0]).toList();
		return new AmbulanceViews.PatientTrip(j.getReference(), j.getStatus(), j.getComplaint(), j.getLocationText(),
				j.getDestination(), van, crew, j.getCreatedAt(), j.getDispatchedAt(), j.getOnSceneAt(),
				j.getTransportingAt(), j.getAtHospitalAt(), j.getClosedAt());
	}

	private AmbulanceJob find(UUID id) {
		return jobs.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job."));
	}

	private AmbulanceJob locked(UUID id) {
		return jobs.findWithLockById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job."));
	}

	private static void requireLive(AmbulanceJob j) {
		if (!j.getStatus().live()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This job has already ended.");
		}
	}

	private Patient patient(UUID id) {
		return patients.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock);
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
