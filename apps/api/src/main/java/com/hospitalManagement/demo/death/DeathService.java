package com.hospitalManagement.demo.death;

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

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.emergency.ErService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;
import com.hospitalManagement.demo.wards.WardService;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Recording a death and releasing the body. The doctor writes the cause in their own
 * words and decides whether the police or coroner must be told; Ìlera never suggests
 * either. Release never waits for a bill.
 */
@Service
public class DeathService {

	public enum ToldHow {

		IN_PERSON, CALL

	}

	public enum IdKind {

		NIN, PASSPORT, DRIVERS, VOTERS, OTHER

	}

	public enum BillTalk {

		AFTER, PLAN, WAIVE_ASK

	}

	public record NewDeath(UUID patientId, UUID erCaseId, @NotNull OffsetDateTime diedAt, @NotNull UUID checkedWith,
			@NotBlank @Size(max = 1000) String cause, boolean needsPolice, @NotNull OffsetDateTime familyToldAt,
			@NotNull ToldHow familyToldHow, @NotBlank @Size(max = 160) String familyToldWho, boolean burialToday) {
	}

	public record Kin(String name, String relationship, String phoneEnd) {
	}

	/**
	 * What the doctor sees before signing: who, where, and facts that bear on telling the
	 * police.
	 */
	public record Prepare(PatientSummary patient, String description, String ward, String bed,
			OffsetDateTime admittedAt, Kin nextOfKin, boolean surgeryInLast24Hours, boolean weaponWound,
			List<String> whenSigned) {
	}

	public record Belonging(UUID id, String item, String countedBy, String secondBy, OffsetDateTime countedAt) {
	}

	public record Step(String key, String label, String state, String detail) {
	}

	public record Release(List<Step> steps, boolean ready, String kinName, String kinRelation, String idKind,
			String idCheckedBy, OffsetDateTime idCheckedAt, OffsetDateTime formSignedAt, String formWitness,
			String billTalk, Long billLeftKobo, String releasedTo, String releasedBy, OffsetDateTime releasedAt,
			List<Belonging> belongings) {
	}

	public record DeathView(UUID id, String reference, PatientSummary patient, String description, String ward,
			String bed, OffsetDateTime diedAt, String confirmedBy, String checkedWith, String cause,
			boolean needsPolice, OffsetDateTime familyToldAt, String familyToldHow, String familyToldWho,
			boolean burialToday, OffsetDateTime signedAt, OffsetDateTime mortuaryAt, OffsetDateTime policeClearedAt,
			String policeReference, Release release, OffsetDateTime familyCallDueAt, OffsetDateTime familyCalledAt,
			String familyCalledBy, String familyCallNote) {
	}

	/**
	 * familyCallDue: the morning call to the family is due and nobody has recorded it
	 * yet.
	 */
	public record Line(UUID id, String reference, String who, String hospitalNumber, OffsetDateTime diedAt,
			boolean burialToday, boolean needsPolice, boolean policeCleared, boolean inMortuary, boolean released,
			boolean familyCallDue) {
	}

	public record PoliceCleared(@NotBlank @Size(max = 60) String reference) {
	}

	public record NewBelongings(@NotEmpty @Size(max = 20) List<@NotBlank @Size(max = 160) String> items,
			@NotNull UUID secondBy) {
	}

	public record IdCheck(@NotBlank @Size(max = 160) String kinName, @NotBlank @Size(max = 60) String relation,
			@NotNull IdKind idKind) {
	}

	public record BillChoice(@NotNull BillTalk when) {
	}

	public record ReleaseTo(@Size(max = 160) String releasedTo) {
	}

	private static final List<String> WHEN_SIGNED = List.of("The bed goes to cleaning",
			"Their bookings, surgeries and referrals are cancelled", "Nothing new is added to the bill",
			"Their record is locked, read only", "Their patient account can no longer sign in");

	private final JdbcTemplate jdbc;

	private final PatientRepository patients;

	private final PatientService patientService;

	private final PatientSummaries summaries;

	private final WardService wards;

	private final ErService er;

	private final BillingService billing;

	private final StaffNames staffNames;

	private final Clock clock;

	private final jakarta.persistence.EntityManager entityManager;

	public DeathService(JdbcTemplate jdbc, PatientRepository patients, PatientService patientService,
			PatientSummaries summaries, WardService wards, ErService er, BillingService billing, StaffNames staffNames,
			Clock clock, jakarta.persistence.EntityManager entityManager) {
		this.jdbc = jdbc;
		this.patients = patients;
		this.patientService = patientService;
		this.summaries = summaries;
		this.wards = wards;
		this.er = er;
		this.billing = billing;
		this.staffNames = staffNames;
		this.clock = clock;
		this.entityManager = entityManager;
	}

	// ---- Before signing
	// --------------------------------------------------------------------

	public Prepare prepare(UUID patientId, UUID erCaseId) {
		UUID pid = resolvePatient(patientId, erCaseId);
		UUID caseId = erCaseId != null ? erCaseId : openCase(pid);
		Patient p = pid == null ? null : patients.findById(pid).orElseThrow();
		if (p != null && p.getDiedAt() != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "A death is already recorded for this person.");
		}
		String description = caseId == null ? null
				: jdbc.queryForObject("SELECT description FROM er_case WHERE id = ?", String.class, caseId);
		Object[] stay = pid == null ? null : stay(pid);
		Kin kin = null;
		if (p != null) {
			Patient open = patientService.decrypted(p);
			kin = open.getEmergencyContactName() == null ? null : new Kin(open.getEmergencyContactName(),
					open.getEmergencyContactRelationship(), phoneEnd(open.getEmergencyContactPhone()));
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		boolean surgery = pid != null && jdbc.queryForObject("""
				SELECT count(*) FROM surgery WHERE patient_id = ? AND status IN ('IN_THEATRE', 'DONE')
				  AND coalesce(finished_at, started_at, starts_at) >= ?
				""", Integer.class, pid, now.minusHours(24)) > 0;
		boolean weapon = caseId != null && Boolean.TRUE
			.equals(jdbc.queryForObject("SELECT weapon_wound FROM er_case WHERE id = ?", Boolean.class, caseId));
		return new Prepare(p == null ? null : summaries.of(p), description, stay == null ? null : (String) stay[1],
				stay == null ? null : (String) stay[2], stay == null ? null : (OffsetDateTime) stay[3], kin, surgery,
				weapon, WHEN_SIGNED);
	}

	// ---- Signing
	// ---------------------------------------------------------------------------

	@Transactional
	public DeathView sign(NewDeath in, UUID doctor) {
		UUID pid = resolvePatient(in.patientId(), in.erCaseId());
		UUID caseId = in.erCaseId() != null ? in.erCaseId() : openCase(pid);
		if (pid != null) {
			List<OffsetDateTime> died = jdbc.queryForList("SELECT died_at FROM patients WHERE id = ? FOR UPDATE",
					OffsetDateTime.class, pid);
			if (died.get(0) != null) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "A death is already recorded for this person.");
			}
		}
		if (caseId != null && jdbc.queryForObject("SELECT count(*) FROM death_record WHERE er_case_id = ?",
				Integer.class, caseId) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "A death is already recorded for this person.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		if (in.diedAt().isAfter(now)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The time of death can't be in the future.");
		}
		if (Duration.between(in.diedAt(), now).toDays() >= 7) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is more than a week ago. Check the date.");
		}
		if (in.familyToldAt().isBefore(in.diedAt()) || in.familyToldAt().isAfter(now)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"The family is told after the death, and not in the future.");
		}
		if (in.checkedWith().equals(doctor)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check with a second person, not yourself.");
		}
		if (jdbc.queryForObject(
				"""
						SELECT (SELECT count(*) FROM doctor WHERE id = ?) + (SELECT count(*) FROM staff WHERE id = ? AND role = 'NURSE' AND active)
						""",
				Integer.class, in.checkedWith(), in.checkedWith()) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"The second check is by a nurse or another doctor.");
		}

		// The stay ends first, so the nights up to the death are on the bill like any
		// other stay.
		UUID admission = null;
		if (pid != null) {
			Object[] stay = stay(pid);
			if (stay != null) {
				admission = (UUID) stay[0];
				String time = in.diedAt()
					.atZoneSameInstant(ClockConfig.LAGOS)
					.toLocalTime()
					.withSecond(0)
					.withNano(0)
					.toString();
				wards.discharge(admission, doctor, "Died at " + time + ". See the death record.");
				// The last nights go on the bill now: once the death is saved, nothing
				// more can be added.
				entityManager.flush();
			}
			jdbc.update(
					"UPDATE admission SET status = 'CANCELLED', cancelled_at = ? WHERE patient_id = ? AND status = 'REQUESTED'",
					now, pid);
			jdbc.update(
					"UPDATE appointment SET status = 'CANCELLED', updated_at = ? WHERE patient_id = ? AND status IN ('PENDING', 'CONFIRMED')",
					now.toLocalDateTime(), pid);
			jdbc.update(
					"UPDATE surgery SET status = 'CANCELLED', cancelled_at = ? WHERE patient_id = ? AND status = 'BOOKED'",
					now, pid);
			jdbc.update(
					"UPDATE referral SET status = 'CANCELLED' WHERE patient_id = ? AND status IN ('SENT', 'ACCEPTED', 'BOOKED')",
					pid);
			jdbc.update("""
					UPDATE ward_med_order SET stopped_by = ?, stopped_at = ?
					WHERE stopped_at IS NULL AND admission_id IN (SELECT id FROM admission WHERE patient_id = ?)
					""", doctor, now, pid);
			jdbc.update("UPDATE nurse_task SET done_by = ?, done_at = ? WHERE patient_id = ? AND done_at IS NULL",
					doctor, now, pid);
			// Medicines not yet handed over are cancelled, and their unpaid lines come
			// off the bill.
			List<UUID> items = jdbc.queryForList("""
					SELECT i.id FROM prescription_item i JOIN prescription r ON r.id = i.prescription_id
					WHERE r.patient_id = ? AND r.status IN ('NEW', 'PREPARING', 'READY')
					""", UUID.class, pid);
			jdbc.update("""
					UPDATE prescription SET status = 'CANCELLED', cancelled_at = ?
					WHERE patient_id = ? AND status IN ('NEW', 'PREPARING', 'READY')
					""", now, pid);
			items.forEach(item -> billing.voidFor("RX_ITEM", item));
		}
		if (caseId != null && "OPEN"
			.equals(jdbc.queryForObject("SELECT status FROM er_case WHERE id = ?", String.class, caseId))) {
			er.close(caseId, ErService.Outcome.DIED, null, doctor);
		}

		UUID id = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO death_record (id, patient_id, er_case_id, admission_id, died_at, confirmed_by, checked_with, cause,
						    needs_police, family_told_at, family_told_how, family_told_who, burial_today, signed_at, family_call_due_at)
						VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
						""",
				id, pid, caseId, admission, in.diedAt(), doctor, in.checkedWith(), in.cause().trim(), in.needsPolice(),
				in.familyToldAt(), in.familyToldHow().name(), in.familyToldWho().trim(), in.burialToday(), now,
				familyCallDue(now));
		jdbc.update("INSERT INTO body_release (death_id) VALUES (?)", id);
		if (pid != null) {
			jdbc.update("UPDATE patients SET died_at = ? WHERE id = ?", in.diedAt(), pid);
		}
		return view(id, true);
	}

	/**
	 * The call to the family is due at 09:00 the morning after the death is signed, in
	 * Lagos.
	 */
	static OffsetDateTime familyCallDue(OffsetDateTime signedAt) {
		return signedAt.atZoneSameInstant(ClockConfig.LAGOS)
			.toLocalDate()
			.plusDays(1)
			.atTime(FAMILY_CALL_AT)
			.atZone(ClockConfig.LAGOS)
			.toOffsetDateTime();
	}

	static final java.time.LocalTime FAMILY_CALL_AT = java.time.LocalTime.of(9, 0);

	public record FamilyCall(@Size(max = 300) String note) {
	}

	/** Records that someone called the family. Once only. */
	@Transactional
	public DeathView familyCalled(UUID id, String note, UUID by, boolean clinical) {
		int n = jdbc.update("""
				UPDATE death_record SET family_called_at = ?, family_called_by = ?, family_call_note = ?
				WHERE id = ? AND family_called_at IS NULL
				""", OffsetDateTime.now(clock), by, note == null || note.isBlank() ? null : note.trim(), id);
		if (n == 0) {
			view(id, clinical);
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The call to the family is already recorded.");
		}
		return view(id, clinical);
	}

	// ---- Reading
	// ---------------------------------------------------------------------------

	/** Deaths not yet released, burials today first; then the last 30 days released. */
	public List<Line> list() {
		OffsetDateTime since = OffsetDateTime.now(clock).minusDays(30);
		List<Object[]> rows = jdbc.query("""
				SELECT d.id, d.reference, d.patient_id, c.description, d.died_at, d.burial_today, d.needs_police,
				    d.police_cleared_at IS NOT NULL, d.mortuary_at IS NOT NULL, r.released_at IS NOT NULL,
				    d.family_called_at IS NULL AND d.family_call_due_at <= ?
				FROM death_record d JOIN body_release r ON r.death_id = d.id LEFT JOIN er_case c ON c.id = d.er_case_id
				WHERE r.released_at IS NULL OR r.released_at >= ? OR d.family_called_at IS NULL
				ORDER BY r.released_at IS NOT NULL, d.burial_today DESC, d.died_at
				""",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class),
						rs.getString(4), rs.getObject(5, OffsetDateTime.class), rs.getBoolean(6), rs.getBoolean(7),
						rs.getBoolean(8), rs.getBoolean(9), rs.getBoolean(10), rs.getBoolean(11) },
				OffsetDateTime.now(clock), since);
		var people = summaries
			.of(patients.findAllById(rows.stream().map(r -> (UUID) r[2]).filter(x -> x != null).toList()));
		return rows.stream().map(r -> {
			PatientSummary p = r[2] == null ? null : people.get((UUID) r[2]);
			return new Line((UUID) r[0], (String) r[1], p != null ? p.name() : (String) r[3],
					p == null ? null : p.hospitalNumber(), (OffsetDateTime) r[4], (boolean) r[5], (boolean) r[6],
					(boolean) r[7], (boolean) r[8], (boolean) r[9], (boolean) r[10]);
		}).toList();
	}

	public UUID forPatient(UUID patientId) {
		return jdbc.queryForList("SELECT id FROM death_record WHERE patient_id = ?", UUID.class, patientId)
			.stream()
			.findFirst()
			.orElseThrow(
					() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No death is recorded for this patient."));
	}

	public UUID patientOf(UUID id) {
		List<UUID> p = jdbc.queryForList("SELECT patient_id FROM death_record WHERE id = ?", UUID.class, id);
		if (p.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that death record.");
		}
		return p.get(0);
	}

	/**
	 * The cause is for the care team; the admin desk sees only whether the police must be
	 * told.
	 */
	public DeathView view(UUID id, boolean clinical) {
		List<DeathView> found = jdbc.query(
				"""
						SELECT d.reference, d.patient_id, c.description, w.name, b.label, d.died_at, d.confirmed_by, d.checked_with, d.cause,
						    d.needs_police, d.family_told_at, d.family_told_how, d.family_told_who, d.burial_today, d.signed_at, d.mortuary_at,
						    d.police_cleared_at, d.police_reference, d.family_call_due_at, d.family_called_at, d.family_called_by,
						    d.family_call_note
						FROM death_record d LEFT JOIN er_case c ON c.id = d.er_case_id LEFT JOIN admission a ON a.id = d.admission_id
						LEFT JOIN ward w ON w.id = a.ward_id LEFT JOIN bed b ON b.id = a.bed_id
						WHERE d.id = ?
						""",
				(rs, i) -> {
					UUID pid = rs.getObject(2, UUID.class);
					PatientSummary p = pid == null ? null : patients.findById(pid).map(summaries::of).orElse(null);
					boolean police = rs.getBoolean(10);
					OffsetDateTime cleared = rs.getObject(17, OffsetDateTime.class);
					return new DeathView(id, rs.getString(1), p, rs.getString(3), rs.getString(4), rs.getString(5),
							rs.getObject(6, OffsetDateTime.class), staffNames.of(rs.getObject(7, UUID.class)),
							staffNames.of(rs.getObject(8, UUID.class)), clinical ? rs.getString(9) : null, police,
							rs.getObject(11, OffsetDateTime.class), rs.getString(12), rs.getString(13),
							rs.getBoolean(14), rs.getObject(15, OffsetDateTime.class),
							rs.getObject(16, OffsetDateTime.class), cleared, rs.getString(18),
							release(id, pid, police, cleared != null), rs.getObject(19, OffsetDateTime.class),
							rs.getObject(20, OffsetDateTime.class), staffNames.of(rs.getObject(21, UUID.class)),
							rs.getString(22));
				}, id);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that death record.");
		}
		return found.get(0);
	}

	// ---- After signing
	// ---------------------------------------------------------------------

	@Transactional
	public DeathView toMortuary(UUID id, UUID by, boolean clinical) {
		patientOf(id);
		jdbc.update("UPDATE death_record SET mortuary_at = ? WHERE id = ? AND mortuary_at IS NULL",
				OffsetDateTime.now(clock), id);
		return view(id, clinical);
	}

	@Transactional
	public DeathView policeCleared(UUID id, String reference, UUID by, boolean clinical) {
		notReleased(id);
		if (jdbc.update("""
				UPDATE death_record SET police_cleared_at = ?, police_cleared_by = ?, police_reference = ?
				WHERE id = ? AND needs_police AND police_cleared_at IS NULL
				""", OffsetDateTime.now(clock), by, reference.trim(), id) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No police report is waiting on this death.");
		}
		return view(id, clinical);
	}

	@Transactional
	public DeathView addBelongings(UUID id, NewBelongings in, UUID by, boolean clinical) {
		notReleased(id);
		if (in.secondBy().equals(by)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Two people count belongings. Pick the second person.");
		}
		if (jdbc.queryForObject("""
				SELECT (SELECT count(*) FROM doctor WHERE id = ?) + (SELECT count(*) FROM staff WHERE id = ? AND active)
				    + (SELECT count(*) FROM admin WHERE id = ?)
				""", Integer.class, in.secondBy(), in.secondBy(), in.secondBy()) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find the second person.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		for (String item : in.items()) {
			jdbc.update(
					"INSERT INTO death_belonging (id, death_id, item, counted_by, second_by, counted_at) VALUES (?, ?, ?, ?, ?, ?)",
					UUID.randomUUID(), id, item.trim(), by, in.secondBy(), now);
		}
		return view(id, clinical);
	}

	@Transactional
	public DeathView checkId(UUID id, IdCheck in, UUID by) {
		notReleased(id);
		jdbc.update(
				"""
						UPDATE body_release SET kin_name = ?, kin_relation = ?, id_kind = ?, id_checked_by = ?, id_checked_at = ? WHERE death_id = ?
						""",
				in.kinName().trim(), in.relation().trim(), in.idKind().name(), by, OffsetDateTime.now(clock), id);
		return view(id, false);
	}

	/** The family signs the release form; the person at the desk witnesses it. */
	@Transactional
	public DeathView formSigned(UUID id, UUID witness) {
		notReleased(id);
		if (jdbc.update(
				"UPDATE body_release SET form_signed_at = ?, form_witness = ? WHERE death_id = ? AND id_checked_at IS NOT NULL",
				OffsetDateTime.now(clock), witness, id) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Check the next of kin's ID first.");
		}
		return view(id, false);
	}

	@Transactional
	public DeathView billTalk(UUID id, BillTalk when) {
		patientOf(id);
		jdbc.update("UPDATE body_release SET bill_talk = ? WHERE death_id = ?", when.name(), id);
		return view(id, false);
	}

	/** Never waits for the bill. */
	@Transactional
	public DeathView release(UUID id, String releasedTo, UUID by) {
		notReleased(id);
		DeathView d = view(id, false);
		if (d.patient() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Link their record in emergency before release.");
		}
		if (!d.release().ready()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					d.release()
						.steps()
						.stream()
						.filter(s -> "WAITING".equals(s.state()))
						.map(Step::label)
						.findFirst()
						.map(l -> "Still to do: " + l + ".")
						.orElse("A step is still to do."));
		}
		String to = releasedTo == null || releasedTo.isBlank() ? d.release().kinName() : releasedTo.trim();
		jdbc.update("UPDATE body_release SET released_to = ?, released_by = ?, released_at = ? WHERE death_id = ?", to,
				by, OffsetDateTime.now(clock), id);
		return view(id, false);
	}

	// ---- Helpers
	// ---------------------------------------------------------------------------

	private Release release(UUID id, UUID patientId, boolean police, boolean cleared) {
		List<Belonging> things = jdbc.query(
				"""
						SELECT id, item, counted_by, second_by, counted_at FROM death_belonging WHERE death_id = ? ORDER BY counted_at, item
						""",
				(rs, i) -> new Belonging(rs.getObject(1, UUID.class), rs.getString(2),
						name(rs.getObject(3, UUID.class)), name(rs.getObject(4, UUID.class)),
						rs.getObject(5, OffsetDateTime.class)),
				id);
		Long left = patientId == null ? null : billing.bill(patientId).dueKobo();
		return jdbc.queryForObject(
				"""
						SELECT kin_name, kin_relation, id_kind, id_checked_by, id_checked_at, form_signed_at, form_witness, bill_talk,
						    released_to, released_by, released_at
						FROM body_release WHERE death_id = ?
						""",
				(rs, i) -> {
					OffsetDateTime idAt = rs.getObject(5, OffsetDateTime.class);
					OffsetDateTime formAt = rs.getObject(6, OffsetDateTime.class);
					List<Step> steps = new ArrayList<>();
					steps.add(new Step("SIGNED", "Death record signed", "DONE", null));
					steps.add(new Step("POLICE", "Police or coroner",
							!police ? "NOT_NEEDED" : cleared ? "DONE" : "WAITING",
							!police ? "Not needed, the doctor recorded"
									: cleared ? "Police report received" : "Waiting for the police report"));
					steps.add(new Step("ID", "Next of kin ID checked", idAt != null ? "DONE" : "WAITING",
							idAt != null ? rs.getString(1) + ", " + rs.getString(3) : null));
					steps.add(new Step("FORM", "Release form signed", formAt != null ? "DONE" : "WAITING", null));
					boolean ready = steps.stream().noneMatch(s -> "WAITING".equals(s.state()));
					return new Release(steps, ready, rs.getString(1), rs.getString(2), rs.getString(3),
							name(rs.getObject(4, UUID.class)), idAt, formAt, name(rs.getObject(7, UUID.class)),
							rs.getString(8), left, rs.getString(9), name(rs.getObject(10, UUID.class)),
							rs.getObject(11, OffsetDateTime.class), things);
				}, id);
	}

	/** Staff and doctors by StaffNames; admins by their own name. */
	private String name(UUID id) {
		if (id == null) {
			return null;
		}
		String n = staffNames.of(id);
		if (n != null) {
			return n;
		}
		return jdbc.queryForList("SELECT first_name || ' ' || last_name FROM admin WHERE id = ?", String.class, id)
			.stream()
			.findFirst()
			.orElse(null);
	}

	private void notReleased(UUID id) {
		List<Boolean> r = jdbc.queryForList("SELECT released_at IS NOT NULL FROM body_release WHERE death_id = ?",
				Boolean.class, id);
		if (r.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that death record.");
		}
		if (r.get(0)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The body was already released.");
		}
	}

	private UUID resolvePatient(UUID patientId, UUID erCaseId) {
		if (patientId == null && erCaseId == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick the patient or the emergency case.");
		}
		if (erCaseId != null) {
			UUID fromCase = er.patientOf(erCaseId);
			if (patientId != null && fromCase != null && !fromCase.equals(patientId)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That emergency case is for someone else.");
			}
			return fromCase != null ? fromCase : patientId;
		}
		if (!patients.existsById(patientId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient.");
		}
		return patientId;
	}

	private UUID openCase(UUID patientId) {
		if (patientId == null) {
			return null;
		}
		return jdbc
			.queryForList("SELECT id FROM er_case WHERE patient_id = ? AND status = 'OPEN'", UUID.class, patientId)
			.stream()
			.findFirst()
			.orElse(null);
	}

	/** [admission, ward, bed, admitted_at] for an open stay, or null. */
	private Object[] stay(UUID patientId) {
		List<Object[]> s = jdbc.query("""
				SELECT a.id, w.name, b.label, a.admitted_at FROM admission a JOIN ward w ON w.id = a.ward_id
				LEFT JOIN bed b ON b.id = a.bed_id WHERE a.patient_id = ? AND a.status = 'ADMITTED'
				""", (rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
				rs.getObject(4, OffsetDateTime.class) }, patientId);
		return s.isEmpty() ? null : s.get(0);
	}

	private static String phoneEnd(String phone) {
		if (phone == null) {
			return null;
		}
		String digits = phone.replaceAll("\\D", "");
		return digits.length() < 2 ? null : digits.substring(digits.length() - 2);
	}

}
