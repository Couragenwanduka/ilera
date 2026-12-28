package com.hospitalManagement.demo.me;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.Period;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.ambulance.AmbulanceService;
import com.hospitalManagement.demo.ambulance.AmbulanceViews;
import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.consent.ConsentKind;
import com.hospitalManagement.demo.consent.ConsentService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;

/**
 * The patient's own app: signing up, the home screen, their profile, their medicines,
 * family they act for, and consent for a procedure. Family access covers visits, the
 * bill, a stay and an ambulance, each switched on or off by the person acted for;
 * results, notes and consents stay with the patient.
 */
@Service
public class MeService {

	public record SignUp(@NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 80) String lastName,
			@NotBlank @Email @Size(max = 160) String email, @NotBlank String password,
			@NotBlank @Size(max = 30) String phoneNumber, @NotBlank @Size(max = 255) String address,
			@NotNull @Past LocalDate dateOfBirth, @NotNull Patient.Gender gender,
			@NotBlank @Size(max = 160) String emergencyContactName,
			@NotBlank @Size(max = 30) String emergencyContactPhone,
			@NotBlank @Size(max = 40) String emergencyContactRelationship, boolean reminders,
			@Size(max = 20) String hospitalNumber, @Size(max = 20) String appCode) {

		/**
		 * Seen at the hospital before: join the desk's record with the code they gave.
		 */
		boolean claiming() {
			return hospitalNumber != null && !hospitalNumber.isBlank();
		}
	}

	public record NextVisit(UUID id, String forName, boolean forMe, LocalDate date, LocalTime time, String doctor,
			String department, String status) {
	}

	public record FamilyAlert(UUID memberId, String name, String kind, String text) {
	}

	public record Home(String firstName, NextVisit nextVisit, int newResults, long dueKobo, int dosesTaken,
			int dosesToday, int readyToCollect, List<FamilyAlert> family) {
	}

	public record Profile(String firstName, String lastName, String hospitalNumber, LocalDate dateOfBirth,
			String phoneNumber, String address, String emergencyContactName, String emergencyContactPhone,
			String emergencyContactRelationship, String language, String hmo, boolean reminders) {
	}

	public record ProfileChange(@NotBlank @Size(max = 30) String phoneNumber, @NotBlank @Size(max = 255) String address,
			@NotBlank @Size(max = 160) String emergencyContactName,
			@NotBlank @Size(max = 30) String emergencyContactPhone,
			@NotBlank @Size(max = 40) String emergencyContactRelationship, @NotBlank @Size(max = 20) String language,
			@Size(max = 80) String hmo, boolean reminders) {
	}

	public record Dose(LocalTime time, boolean taken) {
	}

	public record MyMedicine(UUID itemId, String prescription, String name, String strength, String form,
			String directions, int quantity, String doctor, OffsetDateTime prescribedAt, String status,
			List<Dose> today) {
	}

	public record Medicines(LocalDate today, int taken, int total, List<MyMedicine> medicines, String pharmacyLine) {
	}

	public record Times(@NotNull @Size(max = 6) List<@NotNull LocalTime> times) {
	}

	public record Taken(@NotNull LocalTime time, boolean taken) {
	}

	public record NewLink(@NotBlank @Size(max = 20) String hospitalNumber, @NotNull LocalDate dateOfBirth,
			@NotBlank @Size(max = 40) String relation) {
	}

	public record DeskLink(@NotNull UUID holderId, @NotNull UUID memberId, @NotBlank @Size(max = 40) String relation,
			@NotBlank @Size(max = 200) String note) {
	}

	public record Link(UUID id, UUID personId, String name, String hospitalNumber, String relation, String status,
			OffsetDateTime askedAt, OffsetDateTime answeredAt, String stay, boolean ambulanceOnTheWay, Access access) {
	}

	/** What the link allows. The person acted for sets it. */
	public record Access(boolean visits, boolean bill, boolean stay, boolean ambulance) {
	}

	public record Family(List<Link> iActFor, List<Link> actForMe, List<Link> waitingForMe) {
	}

	/** Amounts are null when the link does not share the bill. */
	public record StayDay(LocalDate day, Long kobo, List<String> lines) {
	}

	public record Stay(UUID memberId, String name, String ward, String bed, OffsetDateTime admittedAt, int day,
			Long dueKobo, List<StayDay> days, List<UUID> consentsToSign) {
	}

	public record ConsentForm(UUID surgeryId, String procedure, OffsetDateTime startsAt, String theatre, String surgeon,
			String whatHappens, String why, String risks, String ifNo, String withNurse, boolean nurseHereNow,
			OffsetDateTime signedAt, List<ConsentQuestion> questions) {
	}

	/** A patient's question to the surgeon, and the answer once given. */
	public record ConsentQuestion(UUID id, String text, OffsetDateTime askedAt, String answer, String answeredBy,
			OffsetDateTime answeredAt) {
	}

	public record Answer(@NotBlank @Size(max = 600) String text) {
	}

	public record Sign(boolean understood, boolean nurseHere) {
	}

	public record Question(@NotBlank @Size(max = 500) String text) {
	}

	public record Explain(@NotBlank @Size(max = 600) String whatHappens, @NotBlank @Size(max = 600) String why,
			@NotBlank @Size(max = 600) String risks, @NotBlank @Size(max = 600) String ifNo) {
	}

	/**
	 * Which reminder wording the patient answered: "Send me visit and medicine reminders
	 * by SMS or email."
	 */
	private static final String REMINDERS_WORDING = "app-reminders-v1";

	/** A nurse with the patient opens the form for them; it stays open for two hours. */
	private static final int NURSE_WINDOW_MINUTES = 120;

	private final JdbcTemplate jdbc;

	private final PatientRepository patients;

	private final PatientService patientService;

	private final ConsentService consents;

	private final com.hospitalManagement.demo.patients.AppCodeService appCodes;

	private final BillingService billing;

	private final AmbulanceService ambulance;

	private final StaffNames staffNames;

	private final Clock clock;

	private final String pharmacyLine;

	private final com.hospitalManagement.demo.sms.SmsService sms;

	public MeService(JdbcTemplate jdbc, PatientRepository patients, PatientService patientService,
			ConsentService consents, BillingService billing, AmbulanceService ambulance, StaffNames staffNames,
			Clock clock, @org.springframework.beans.factory.annotation.Value("${pharmacy.line:}") String pharmacyLine,
			com.hospitalManagement.demo.patients.AppCodeService appCodes,
			com.hospitalManagement.demo.sms.SmsService sms) {
		this.sms = sms;
		this.appCodes = appCodes;
		this.jdbc = jdbc;
		this.patients = patients;
		this.patientService = patientService;
		this.consents = consents;
		this.billing = billing;
		this.ambulance = ambulance;
		this.staffNames = staffNames;
		this.clock = clock;
		this.pharmacyLine = pharmacyLine == null || pharmacyLine.isBlank() ? null : pharmacyLine.trim();
	}

	// ---- Signing up
	// ------------------------------------------------------------------------

	@Transactional
	public Patient signUp(SignUp in) {
		int bytes = in.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
		if (in.password().length() < 10 || bytes > 72) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Choose a password of at least 10 characters (72 at most).");
		}
		if (Period.between(in.dateOfBirth(), LocalDate.now(clock.withZone(ClockConfig.LAGOS))).getYears() > 120) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the date of birth.");
		}
		String email = in.email().trim().toLowerCase();
		if (patients.existsByEmailHash(patientService.hashEmail(email))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"An account already uses this email. Sign in instead.");
		}
		PatientDTO d = new PatientDTO();
		d.setFirstName(in.firstName().trim());
		d.setLastName(in.lastName().trim());
		d.setEmail(email);
		d.setPassword(in.password());
		d.setPhoneNumber(in.phoneNumber().trim());
		d.setAddress(in.address().trim());
		d.setDateOfBirth(in.dateOfBirth());
		d.setGender(in.gender());
		d.setEmergencyContactName(in.emergencyContactName().trim());
		d.setEmergencyContactPhone(in.emergencyContactPhone().trim());
		d.setEmergencyContactRelationship(in.emergencyContactRelationship().trim());
		Patient p;
		if (in.claiming()) {
			if (in.appCode() == null || in.appCode().isBlank()) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type the app code the desk gave you.");
			}
			p = patientService.claim(appCodes.check(in.hospitalNumber(), in.appCode()), d);
		}
		else {
			p = patientService.createPatient(d);
		}
		consents.record(p.getId(), ConsentKind.REMINDERS, in.reminders(), REMINDERS_WORDING, p.getId());
		return p;
	}

	// ---- Home
	// ------------------------------------------------------------------------------

	public Home home(UUID me) {
		Patient p = patients.findById(me).orElseThrow();
		LocalDate today = today();
		List<UUID> people = new ArrayList<>(List.of(me));
		people.addAll(activeMembers(me, com.hospitalManagement.demo.security.FamilyScope.VISITS));
		NextVisit next = jdbc
			.query("""
					SELECT a.id, a.patient_id, p.first_name, a.appointment_date, a.appointment_time, d.first_name || ' ' || d.last_name,
					    d.department, a.status
					FROM appointment a JOIN doctor d ON d.id = a.doctors_id JOIN patients p ON p.id = a.patient_id
					WHERE a.patient_id = ANY(?) AND a.status IN ('PENDING', 'CONFIRMED') AND a.appointment_date >= ?
					ORDER BY a.appointment_date, a.appointment_time LIMIT 1
					""",
					(rs, i) -> new NextVisit(rs.getObject(1, UUID.class), rs.getString(3),
							me.equals(rs.getObject(2, UUID.class)), rs.getObject(4, LocalDate.class),
							rs.getObject(5, LocalTime.class), "Dr " + rs.getString(6), rs.getString(7),
							rs.getString(8)),
					people.toArray(UUID[]::new), today)
			.stream()
			.findFirst()
			.orElse(null);
		int results = jdbc.queryForObject("""
				SELECT count(*) FROM lab_result r JOIN lab_order o ON o.id = r.order_id
				WHERE o.patient_id = ? AND r.signed_at >= ?
				""", Integer.class, me, OffsetDateTime.now(clock).minusDays(14));
		Medicines meds = medicines(me);
		int ready = jdbc.queryForObject("SELECT count(*) FROM prescription WHERE patient_id = ? AND status = 'READY'",
				Integer.class, me);
		List<FamilyAlert> alerts = new ArrayList<>();
		for (Link l : family(me).iActFor()) {
			if (l.stay() != null) {
				alerts.add(new FamilyAlert(l.personId(), l.name(), "STAY", "In hospital · " + l.stay()));
			}
			if (l.ambulanceOnTheWay()) {
				alerts.add(new FamilyAlert(l.personId(), l.name(), "AMBULANCE", "Ambulance on the way"));
			}
		}
		return new Home(p.getFirstName(), next, results, billing.bill(me).dueKobo(), meds.taken(), meds.total(), ready,
				alerts);
	}

	// ---- Profile
	// ---------------------------------------------------------------------------

	public Profile profile(UUID me) {
		Patient p = patientService.decrypted(patients.findById(me).orElseThrow());
		Object[] pref = preference(me);
		return new Profile(p.getFirstName(), p.getLastName(), p.getHospitalNumber(), p.getDateOfBirth(),
				p.getPhoneNumber(), p.getAddress(), p.getEmergencyContactName(), p.getEmergencyContactPhone(),
				p.getEmergencyContactRelationship(), (String) pref[0], (String) pref[1],
				consents.isGranted(me, ConsentKind.REMINDERS));
	}

	@Transactional
	public Profile changeProfile(UUID me, ProfileChange in) throws Exception {
		Patient p = patientService.decrypted(patients.findById(me).orElseThrow());
		Patient changed = new Patient();
		changed.setFirstName(p.getFirstName());
		changed.setLastName(p.getLastName());
		changed.setEmail(p.getEmail());
		changed.setDateOfBirth(p.getDateOfBirth());
		changed.setGender(p.getGender());
		changed.setPhoneNumber(in.phoneNumber().trim());
		changed.setAddress(in.address().trim());
		changed.setEmergencyContactName(in.emergencyContactName().trim());
		changed.setEmergencyContactPhone(in.emergencyContactPhone().trim());
		changed.setEmergencyContactRelationship(in.emergencyContactRelationship().trim());
		patientService.updatePatient(me, changed);
		jdbc.update(
				"""
						INSERT INTO patient_preference (patient_id, language, hmo, updated_at) VALUES (?, ?, ?, ?)
						ON CONFLICT (patient_id) DO UPDATE SET language = EXCLUDED.language, hmo = EXCLUDED.hmo, updated_at = EXCLUDED.updated_at
						""",
				me, in.language().trim(), blank(in.hmo()), OffsetDateTime.now(clock));
		if (consents.isGranted(me, ConsentKind.REMINDERS) != in.reminders()) {
			consents.record(me, ConsentKind.REMINDERS, in.reminders(), REMINDERS_WORDING, me);
		}
		return profile(me);
	}

	// ---- Medicines
	// -------------------------------------------------------------------------

	/**
	 * Medicines from the last 180 days that were not cancelled, with today's doses at the
	 * times the patient set.
	 */
	public Medicines medicines(UUID me) {
		LocalDate today = today();
		List<MyMedicine> out = jdbc.query(
				"""
						SELECT i.id, p.reference, m.name, m.strength, m.form, i.directions, i.quantity, p.prescribed_by, p.prescribed_at, p.status
						FROM prescription p JOIN prescription_item i ON i.prescription_id = p.id JOIN medicine m ON m.id = i.medicine_id
						WHERE p.patient_id = ? AND p.status <> 'CANCELLED' AND p.prescribed_at >= ?
						ORDER BY p.prescribed_at DESC, i.position
						""",
				(rs, i) -> {
					UUID item = rs.getObject(1, UUID.class);
					List<Dose> doses = jdbc.query("""
							SELECT r.at_time, t.item_id IS NOT NULL FROM medicine_reminder r
							LEFT JOIN dose_taken t ON t.item_id = r.item_id AND t.at_time = r.at_time AND t.day = ?
							WHERE r.item_id = ? ORDER BY r.at_time
							""", (r2, j) -> new Dose(r2.getObject(1, LocalTime.class), r2.getBoolean(2)), today, item);
					return new MyMedicine(item, rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
							rs.getString(6), rs.getInt(7), staffNames.of(rs.getObject(8, UUID.class)),
							rs.getObject(9, OffsetDateTime.class), rs.getString(10), doses);
				}, me, OffsetDateTime.now(clock).minusDays(180));
		int total = out.stream().mapToInt(m -> m.today().size()).sum();
		int taken = (int) out.stream().flatMap(m -> m.today().stream()).filter(Dose::taken).count();
		return new Medicines(today, taken, total, out, pharmacyLine);
	}

	@Transactional
	public Medicines setTimes(UUID me, UUID itemId, List<LocalTime> times) {
		ownItem(me, itemId);
		jdbc.update("DELETE FROM medicine_reminder WHERE item_id = ?", itemId);
		for (LocalTime t : times.stream().map(x -> x.withSecond(0).withNano(0)).distinct().sorted().toList()) {
			jdbc.update("INSERT INTO medicine_reminder (item_id, at_time, patient_id) VALUES (?, ?, ?)", itemId, t, me);
		}
		return medicines(me);
	}

	@Transactional
	public Medicines markDose(UUID me, UUID itemId, Taken in) {
		ownItem(me, itemId);
		LocalTime t = in.time().withSecond(0).withNano(0);
		if (jdbc.queryForObject("SELECT count(*) FROM medicine_reminder WHERE item_id = ? AND at_time = ?",
				Integer.class, itemId, t) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Set that time for this medicine first.");
		}
		LocalDate today = today();
		if (in.taken()) {
			jdbc.update(
					"""
							INSERT INTO dose_taken (item_id, day, at_time, patient_id, marked_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
							""",
					itemId, today, t, me, OffsetDateTime.now(clock));
		}
		else {
			jdbc.update("DELETE FROM dose_taken WHERE item_id = ? AND day = ? AND at_time = ?", itemId, today, t);
		}
		return medicines(me);
	}

	// ---- Family
	// ----------------------------------------------------------------------------

	public Family family(UUID me) {
		return new Family(links("l.holder_id = ? AND l.status = 'ACTIVE'", "l.member_id", me),
				links("l.member_id = ? AND l.status = 'ACTIVE'", "l.holder_id", me),
				links("l.member_id = ? AND l.status = 'ASKED'", "l.holder_id", me));
	}

	/**
	 * Asks to act for someone. They need their hospital number and date of birth, and
	 * they say yes themselves.
	 */
	@Transactional
	public Family ask(UUID me, NewLink in) {
		List<UUID> found = jdbc.queryForList(
				"SELECT id FROM patients WHERE hospital_number = ? AND date_of_birth = ? AND died_at IS NULL",
				UUID.class, in.hospitalNumber().trim().toUpperCase(), in.dateOfBirth());
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND,
					"We could not find someone with that hospital number and date of birth.");
		}
		UUID member = found.get(0);
		if (member.equals(me)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is your own record.");
		}
		insertLink(me, member, in.relation(), "ASKED", null, null);
		return family(me);
	}

	@Transactional
	public Family answer(UUID me, UUID linkId, boolean yes) {
		if (jdbc.update(
				"UPDATE family_link SET status = ?, answered_at = ?, confirmed_by = ? WHERE id = ? AND member_id = ? AND status = 'ASKED'",
				yes ? "ACTIVE" : "DECLINED", OffsetDateTime.now(clock), yes ? me : null, linkId, me) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "There is no request like that waiting for you.");
		}
		return family(me);
	}

	/** The person acted for chooses what the link allows. */
	@Transactional
	public Family setAccess(UUID me, UUID linkId, Access a) {
		if (jdbc.update(
				"""
						UPDATE family_link SET can_visits = ?, can_bill = ?, can_stay = ?, can_ambulance = ?, access_changed_at = ?
						WHERE id = ? AND member_id = ? AND status IN ('ASKED', 'ACTIVE')
						""",
				a.visits(), a.bill(), a.stay(), a.ambulance(), OffsetDateTime.now(clock), linkId, me) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that family link.");
		}
		return family(me);
	}

	/** Either person can end it at any time. */
	@Transactional
	public Family end(UUID me, UUID linkId) {
		if (jdbc.update("""
				UPDATE family_link SET status = 'ENDED', ended_at = ?, ended_by = ?
				WHERE id = ? AND (holder_id = ? OR member_id = ?) AND status IN ('ASKED', 'ACTIVE')
				""", OffsetDateTime.now(clock), me, linkId, me, me) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that family link.");
		}
		return family(me);
	}

	/** At the desk, in person: for a child or someone who cannot use the app. */
	@Transactional
	public Link deskLink(DeskLink in, UUID admin) {
		if (in.holderId().equals(in.memberId())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick two different people.");
		}
		if (jdbc.queryForObject("SELECT count(*) FROM patients WHERE id IN (?, ?) AND died_at IS NULL", Integer.class,
				in.holderId(), in.memberId()) < 2) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find both patients.");
		}
		UUID id = insertLink(in.holderId(), in.memberId(), in.relation(), "ACTIVE", admin, in.note().trim());
		return links("l.id = ?", "l.member_id", id).get(0);
	}

	public Stay stay(UUID me, UUID memberId) {
		requireActsFor(me, memberId, com.hospitalManagement.demo.security.FamilyScope.STAY);
		boolean money = activeMembers(me, com.hospitalManagement.demo.security.FamilyScope.BILL).contains(memberId);
		Patient p = patients.findById(memberId).orElseThrow();
		List<Object[]> s = jdbc.query("""
				SELECT a.id, w.name, b.label, a.admitted_at FROM admission a JOIN ward w ON w.id = a.ward_id
				LEFT JOIN bed b ON b.id = a.bed_id WHERE a.patient_id = ? AND a.status = 'ADMITTED'
				""", (rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
				rs.getObject(4, OffsetDateTime.class) }, memberId);
		if (s.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "They are not staying in hospital right now.");
		}
		OffsetDateTime admitted = (OffsetDateTime) s.get(0)[3];
		LocalDate from = admitted.atZoneSameInstant(ClockConfig.LAGOS).toLocalDate();
		List<StayDay> days = new ArrayList<>();
		jdbc.query(
				"""
						SELECT (created_at AT TIME ZONE 'Africa/Lagos')::date, sum(amount_kobo), array_agg(description ORDER BY created_at)
						FROM charge WHERE patient_id = ? AND status <> 'VOID' AND created_at >= ? GROUP BY 1 ORDER BY 1
						""",
				rs -> {
					days.add(new StayDay(rs.getObject(1, LocalDate.class), money ? rs.getLong(2) : null,
							List.of((String[]) rs.getArray(3).getArray())));
				}, memberId, admitted);
		List<UUID> toSign = jdbc.queryForList("""
				SELECT c.surgery_id FROM procedure_consent c JOIN surgery s ON s.id = c.surgery_id
				WHERE s.patient_id = ? AND s.status = 'BOOKED' AND c.signed_at IS NULL
				""", UUID.class, memberId);
		return new Stay(memberId, p.getFirstName() + " " + p.getLastName(), (String) s.get(0)[1], (String) s.get(0)[2],
				admitted, (int) java.time.temporal.ChronoUnit.DAYS.between(from, today()) + 1,
				money ? billing.bill(memberId).dueKobo() : null, days, toSign);
	}

	public AmbulanceViews.PatientTrip ambulanceFor(UUID me, UUID memberId) {
		requireActsFor(me, memberId, com.hospitalManagement.demo.security.FamilyScope.AMBULANCE);
		return ambulance.mine(memberId);
	}

	// ---- Consent for a procedure
	// -------------------------------------------------------------

	/** The surgeon writes what the patient reads, in plain words. */
	@Transactional
	public ConsentForm explain(UUID surgeryId, Explain in, UUID doctor) {
		String status = surgeryStatus(surgeryId);
		if (!"BOOKED".equals(status)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Consent is only for a surgery still booked.");
		}
		if (jdbc.queryForObject("SELECT count(*) FROM procedure_consent WHERE surgery_id = ? AND signed_at IS NOT NULL",
				Integer.class, surgeryId) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"The patient already signed. Book a new consent if it changed.");
		}
		jdbc.update(
				"""
						INSERT INTO procedure_consent (surgery_id, what_happens, why, risks, if_no, written_by, written_at)
						VALUES (?, ?, ?, ?, ?, ?, ?)
						ON CONFLICT (surgery_id) DO UPDATE SET what_happens = EXCLUDED.what_happens, why = EXCLUDED.why, risks = EXCLUDED.risks,
						    if_no = EXCLUDED.if_no, written_by = EXCLUDED.written_by, written_at = EXCLUDED.written_at
						""",
				surgeryId, in.whatHappens().trim(), in.why().trim(), in.risks().trim(), in.ifNo().trim(), doctor,
				OffsetDateTime.now(clock));
		return form(surgeryId);
	}

	@Transactional
	public ConsentForm nurseWith(UUID surgeryId, UUID nurse) {
		if (jdbc.update(
				"UPDATE procedure_consent SET with_nurse = ?, with_at = ? WHERE surgery_id = ? AND signed_at IS NULL",
				nurse, OffsetDateTime.now(clock), surgeryId) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"There is no consent waiting to be signed for this surgery.");
		}
		return form(surgeryId);
	}

	public List<ConsentForm> myConsents(UUID me) {
		return jdbc.queryForList("""
				SELECT c.surgery_id FROM procedure_consent c JOIN surgery s ON s.id = c.surgery_id
				WHERE s.patient_id = ? AND (s.status = 'BOOKED' OR c.signed_at IS NOT NULL) ORDER BY s.starts_at DESC
				""", UUID.class, me).stream().map(this::form).toList();
	}

	public ConsentForm myConsent(UUID me, UUID surgeryId) {
		ownSurgery(me, surgeryId);
		return form(surgeryId);
	}

	/** Only the patient signs, on their own phone, with the nurse beside them. */
	@Transactional
	public ConsentForm sign(UUID me, UUID surgeryId, Sign in) {
		ownSurgery(me, surgeryId);
		if (!in.understood() || !in.nurseHere()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tick both to sign.");
		}
		ConsentForm f = form(surgeryId);
		if (f.signedAt() != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "You already signed this.");
		}
		if (!"BOOKED".equals(surgeryStatus(surgeryId))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This surgery is no longer booked.");
		}
		if (!f.nurseHereNow()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Ask the nurse to open this for you first.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		UUID nurse = jdbc.queryForObject("SELECT with_nurse FROM procedure_consent WHERE surgery_id = ?", UUID.class,
				surgeryId);
		jdbc.update("UPDATE procedure_consent SET signed_at = ? WHERE surgery_id = ?", now, surgeryId);
		// The theatre's consent check is ticked by the nurse who was there.
		jdbc.update(
				"""
						INSERT INTO surgery_check (surgery_id, check_key, done_by, done_at) VALUES (?, 'CONSENT', ?, ?) ON CONFLICT DO NOTHING
						""",
				surgeryId, nurse, now);
		return form(surgeryId);
	}

	/** At most this many questions waiting for the surgeon at once. */
	static final int OPEN_QUESTIONS = 5;

	@Transactional
	public ConsentForm ask(UUID me, UUID surgeryId, String text) {
		ownSurgery(me, surgeryId);
		// Locks the consent, so two questions sent at once still count against the limit.
		if (jdbc
			.queryForList(
					"SELECT surgery_id FROM procedure_consent WHERE surgery_id = ? AND signed_at IS NULL FOR UPDATE",
					UUID.class, surgeryId)
			.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"There is no consent waiting for you on this surgery.");
		}
		if (jdbc.queryForObject("SELECT count(*) FROM consent_question WHERE surgery_id = ? AND answer IS NULL",
				Integer.class, surgeryId) >= OPEN_QUESTIONS) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"The surgeon has not answered your earlier questions yet. Ask the nurse if it is urgent.");
		}
		jdbc.update("INSERT INTO consent_question (id, surgery_id, text, asked_at) VALUES (?, ?, ?, ?)",
				UUID.randomUUID(), surgeryId, text.trim(), OffsetDateTime.now(clock));
		return form(surgeryId);
	}

	/**
	 * A doctor answers in writing; the patient reads it in the app before signing. Kept
	 * as written.
	 */
	@Transactional
	public ConsentForm answer(UUID surgeryId, UUID questionId, String text, UUID doctor) {
		if (jdbc.update("""
				UPDATE consent_question SET answer = ?, answered_by = ?, answered_at = ?
				WHERE id = ? AND surgery_id = ? AND answer IS NULL
				""", text.trim(), doctor, OffsetDateTime.now(clock), questionId, surgeryId) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"That question is already answered, or it is not on this consent.");
		}
		// A plain nudge, only for patients who said yes to texts: nothing about the
		// operation shows on a locked phone.
		UUID patient = jdbc.queryForObject("SELECT patient_id FROM surgery WHERE id = ?", UUID.class, surgeryId);
		if (consents.isGranted(patient, ConsentKind.REMINDERS)) {
			sms.sendAfterCommit(com.hospitalManagement.demo.sms.SmsService.Kind.CONSENT_ANSWER, questionId,
					com.hospitalManagement.demo.sms.SmsService.Who.PATIENT, patient,
					"Ìlera: you have a new answer waiting in the app. Open Ìlera to read it.");
		}
		return form(surgeryId);
	}

	private List<ConsentQuestion> questions(UUID surgeryId) {
		return jdbc.query(
				"""
						SELECT id, text, asked_at, answer, answered_by, answered_at FROM consent_question WHERE surgery_id = ? ORDER BY asked_at
						""",
				(rs, i) -> new ConsentQuestion(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getObject(3, OffsetDateTime.class), rs.getString(4),
						staffNames.of(rs.getObject(5, UUID.class)), rs.getObject(6, OffsetDateTime.class)),
				surgeryId);
	}

	public ConsentForm staffForm(UUID surgeryId) {
		surgeryStatus(surgeryId);
		return form(surgeryId);
	}

	// ---- Helpers
	// ---------------------------------------------------------------------------

	private ConsentForm form(UUID surgeryId) {
		List<ConsentForm> f = jdbc.query(
				"""
						SELECT s.procedure, s.starts_at, t.name, s.surgeon_id, c.what_happens, c.why, c.risks, c.if_no, c.with_nurse, c.with_at,
						    c.signed_at
						FROM procedure_consent c JOIN surgery s ON s.id = c.surgery_id JOIN theatre t ON t.id = s.theatre_id WHERE c.surgery_id = ?
						""",
				(rs, i) -> {
					OffsetDateTime withAt = rs.getObject(10, OffsetDateTime.class);
					boolean here = withAt != null
							&& withAt.isAfter(OffsetDateTime.now(clock).minusMinutes(NURSE_WINDOW_MINUTES));
					return new ConsentForm(surgeryId, rs.getString(1), rs.getObject(2, OffsetDateTime.class),
							rs.getString(3), staffNames.of(rs.getObject(4, UUID.class)), rs.getString(5),
							rs.getString(6), rs.getString(7), rs.getString(8),
							staffNames.of(rs.getObject(9, UUID.class)), here, rs.getObject(11, OffsetDateTime.class),
							null);
				}, surgeryId);
		if (f.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The surgeon has not written the consent yet.");
		}
		ConsentForm c = f.get(0);
		return new ConsentForm(c.surgeryId(), c.procedure(), c.startsAt(), c.theatre(), c.surgeon(), c.whatHappens(),
				c.why(), c.risks(), c.ifNo(), c.withNurse(), c.nurseHereNow(), c.signedAt(), questions(surgeryId));
	}

	private String surgeryStatus(UUID surgeryId) {
		return jdbc.queryForList("SELECT status FROM surgery WHERE id = ?", String.class, surgeryId)
			.stream()
			.findFirst()
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that surgery."));
	}

	private void ownSurgery(UUID me, UUID surgeryId) {
		if (jdbc.queryForObject("SELECT count(*) FROM surgery WHERE id = ? AND patient_id = ?", Integer.class,
				surgeryId, me) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that surgery.");
		}
	}

	private void ownItem(UUID me, UUID itemId) {
		if (jdbc.queryForObject("""
				SELECT count(*) FROM prescription_item i JOIN prescription p ON p.id = i.prescription_id
				WHERE i.id = ? AND p.patient_id = ? AND p.status <> 'CANCELLED'
				""", Integer.class, itemId, me) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that medicine.");
		}
	}

	private void requireActsFor(UUID me, UUID memberId, com.hospitalManagement.demo.security.FamilyScope scope) {
		if (!activeMembers(me, scope).contains(memberId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "They have not shared this with you.");
		}
	}

	private List<UUID> activeMembers(UUID me, com.hospitalManagement.demo.security.FamilyScope scope) {
		return jdbc.queryForList(
				"SELECT member_id FROM family_link WHERE holder_id = ? AND status = 'ACTIVE' AND " + scope.column(),
				UUID.class, me);
	}

	private UUID insertLink(UUID holder, UUID member, String relation, String status, UUID confirmedBy, String note) {
		if (jdbc.queryForObject("SELECT count(*) FROM patients WHERE id = ? AND died_at IS NOT NULL", Integer.class,
				holder) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This person has died. Their record is read only.");
		}
		if (jdbc.queryForObject(
				"SELECT count(*) FROM family_link WHERE holder_id = ? AND member_id = ? AND status IN ('ASKED', 'ACTIVE')",
				Integer.class, holder, member) > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"There is already a link or a request for this person.");
		}
		UUID id = UUID.randomUUID();
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update(
				"""
						INSERT INTO family_link (id, holder_id, member_id, relation, status, asked_at, answered_at, confirmed_by, desk_note)
						VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
						""",
				id, holder, member, relation.trim(), status, now, confirmedBy == null ? null : now, confirmedBy, note);
		return id;
	}

	/**
	 * Links, naming the other person; the stay and ambulance are shown only for people I
	 * act for.
	 */
	private List<Link> links(String where, String other, UUID arg) {
		boolean showCare = other.equals("l.member_id");
		return jdbc.query(
				"""
						SELECT l.id, p.id, p.first_name || ' ' || p.last_name, p.hospital_number, l.relation, l.status, l.asked_at, l.answered_at,
						    (SELECT w.name || coalesce(', ' || b.label, '') FROM admission a JOIN ward w ON w.id = a.ward_id
						       LEFT JOIN bed b ON b.id = a.bed_id WHERE a.patient_id = p.id AND a.status = 'ADMITTED'),
						    EXISTS (SELECT 1 FROM ambulance_job j WHERE j.patient_id = p.id AND j.status IN ('NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING')),
						    l.can_visits, l.can_bill, l.can_stay, l.can_ambulance
						FROM family_link l JOIN patients p ON p.id = """
						+ other + " WHERE " + where + " ORDER BY l.asked_at",
				(rs, i) -> new Link(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
						rs.getString(4), rs.getString(5), rs.getString(6), rs.getObject(7, OffsetDateTime.class),
						rs.getObject(8, OffsetDateTime.class), showCare && rs.getBoolean(13) ? rs.getString(9) : null,
						showCare && rs.getBoolean(14) && rs.getBoolean(10),
						new Access(rs.getBoolean(11), rs.getBoolean(12), rs.getBoolean(13), rs.getBoolean(14))),
				arg);
	}

	private Object[] preference(UUID me) {
		return jdbc
			.query("SELECT language, hmo FROM patient_preference WHERE patient_id = ?",
					(rs, i) -> new Object[] { rs.getString(1), rs.getString(2) }, me)
			.stream()
			.findFirst()
			.orElse(new Object[] { "English", null });
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	private static String blank(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
