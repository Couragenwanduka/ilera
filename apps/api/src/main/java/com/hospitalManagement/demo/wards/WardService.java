package com.hospitalManagement.demo.wards;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/** Asking for a bed, giving one, cleaning it, and sending the patient home. */
@Service
public class WardService {

	private static final EnumSet<Admission.Status> OPEN = EnumSet.of(Admission.Status.REQUESTED,
			Admission.Status.ADMITTED);

	private final WardRepository wards;

	private final BedRepository beds;

	private final AdmissionRepository admissions;

	private final PatientRepository patients;

	private final DoctorRepository doctors;

	private final PatientSummaries summaries;

	private final StaffNames staffNames;

	private final BillingService billing;

	private final Clock clock;

	private final org.springframework.jdbc.core.JdbcTemplate jdbc;

	public WardService(WardRepository wards, BedRepository beds, AdmissionRepository admissions,
			PatientRepository patients, DoctorRepository doctors, PatientSummaries summaries, StaffNames staffNames,
			BillingService billing, Clock clock, org.springframework.jdbc.core.JdbcTemplate jdbc) {
		this.jdbc = jdbc;
		this.wards = wards;
		this.beds = beds;
		this.admissions = admissions;
		this.patients = patients;
		this.doctors = doctors;
		this.summaries = summaries;
		this.staffNames = staffNames;
		this.billing = billing;
		this.clock = clock;
	}

	// ---- Wards and beds
	// ---------------------------------------------------------------------

	@Transactional(readOnly = true)
	public List<WardViews.WardSummary> overview() {
		Map<UUID, List<Bed>> byWard = beds.findAllByOrderByPosition()
			.stream()
			.collect(Collectors.groupingBy(Bed::getWardId));
		return wards.findAllByOrderByPosition()
			.stream()
			.map(w -> summary(w, byWard.getOrDefault(w.getId(), List.of())))
			.toList();
	}

	@Transactional(readOnly = true)
	public WardViews.WardDetail ward(UUID wardId) {
		Ward w = findWard(wardId);
		List<Bed> list = beds.findByWardIdOrderByPosition(wardId);
		List<Admission> here = admissions.findByStatusAndWardId(Admission.Status.ADMITTED, wardId);
		Map<UUID, PatientSummary> people = summaries.of(here.stream().map(Admission::getPatient).distinct().toList());
		Map<UUID, Admission> byBed = here.stream().collect(Collectors.toMap(Admission::getBedId, Function.identity()));
		List<WardViews.BedView> out = list.stream().map(b -> {
			Admission a = byBed.get(b.getId());
			WardViews.Stay stay = a == null ? null
					: new WardViews.Stay(a.getId(), people.get(a.getPatient().getId()), a.getReason(),
							lines(a.getCarePlan()), StaffNames.doctor(a.getRequestedBy()), a.getAdmittedAt(),
							day(a.getAdmittedAt()));
			return new WardViews.BedView(b.getId(), b.getLabel(), b.getState().name(), stay);
		}).toList();
		return new WardViews.WardDetail(summary(w, list), out);
	}

	@Transactional
	public WardViews.BedView clean(UUID bedId) {
		Bed b = beds.findWithLockById(bedId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that bed."));
		if (b.getState() != Bed.State.CLEANING) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This bed is not waiting to be cleaned.");
		}
		b.setState(Bed.State.FREE);
		return new WardViews.BedView(b.getId(), b.getLabel(), b.getState().name(), null);
	}

	// ---- Admissions
	// -------------------------------------------------------------------------

	@Transactional
	public WardViews.AdmissionView request(UUID doctorId, WardViews.NewAdmission in) {
		Patient p = patients.findById(in.patientId())
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		findWard(in.wardId());
		admissions.findFirstByPatientIdAndStatusIn(p.getId(), OPEN).ifPresent(a -> {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					p.getFirstName() + (a.getStatus() == Admission.Status.ADMITTED ? " is already on a ward."
							: " is already waiting for a bed."));
		});
		Admission a = new Admission();
		a.setPatient(p);
		a.setVisitId(in.visitId());
		a.setWardId(in.wardId());
		a.setStatus(Admission.Status.REQUESTED);
		a.setReason(in.reason().trim());
		List<String> plan = in.carePlan() == null ? List.of()
				: in.carePlan().stream().map(String::trim).filter(s -> !s.isEmpty()).distinct().toList();
		a.setCarePlan(plan.isEmpty() ? null : String.join("\n", plan));
		if (in.expectedDischarge() != null) {
			java.time.LocalDate today = java.time.LocalDate.now(clock.withZone(ClockConfig.LAGOS));
			if (in.expectedDischarge().isBefore(today) || in.expectedDischarge().isAfter(today.plusDays(365))) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"The expected day home should be from today to a year ahead.");
			}
			a.setExpectedDischarge(in.expectedDischarge());
		}
		a.setRequestedBy(doctors.getReferenceById(doctorId));
		a.setRequestedAt(OffsetDateTime.now(clock));
		return view(admissions.saveAndFlush(a), false);
	}

	/** Waiting for a bed, oldest first, each with the free beds on the ward asked for. */
	@Transactional(readOnly = true)
	public List<WardViews.AdmissionView> waiting() {
		return admissions.findByStatusOrderByRequestedAt(Admission.Status.REQUESTED)
			.stream()
			.map(a -> view(a, true))
			.toList();
	}

	/** A doctor's patients who are waiting for a bed or on a ward. */
	@Transactional(readOnly = true)
	public List<WardViews.AdmissionView> mine(UUID doctorId) {
		return admissions.findByRequestedByIdAndStatusInOrderByRequestedAt(doctorId, OPEN)
			.stream()
			.map(a -> view(a, false))
			.toList();
	}

	@Transactional(readOnly = true)
	public WardViews.AdmissionView get(UUID id) {
		return view(find(id), false);
	}

	@Transactional
	public WardViews.AdmissionView giveBed(UUID id, UUID bedId, UUID by) {
		Admission a = find(id);
		if (a.getStatus() != Admission.Status.REQUESTED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient is not waiting for a bed.");
		}
		Bed b = beds.findWithLockById(bedId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that bed."));
		if (!b.getWardId().equals(a.getWardId())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That bed is on a different ward.");
		}
		if (b.getState() != Bed.State.FREE) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					b.getLabel() + " is not free any more. Choose another.");
		}
		b.setState(Bed.State.OCCUPIED);
		a.setBedId(b.getId());
		a.setBedGivenBy(by);
		a.setAdmittedAt(OffsetDateTime.now(clock));
		a.setStatus(Admission.Status.ADMITTED);
		return view(a, false);
	}

	@Transactional
	public WardViews.AdmissionView cancel(UUID id, UUID doctorId) {
		Admission a = find(id);
		if (!a.getRequestedBy().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"Only the doctor who asked for the bed can cancel it.");
		}
		if (a.getStatus() != Admission.Status.REQUESTED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"The bed was already given. Discharge the patient instead.");
		}
		a.setStatus(Admission.Status.CANCELLED);
		a.setCancelledAt(OffsetDateTime.now(clock));
		return view(a, false);
	}

	/**
	 * The doctor sends the patient home. The bed goes to cleaning. The bill never holds a
	 * patient.
	 */
	@Transactional
	public WardViews.AdmissionView discharge(UUID id, UUID doctorId, String summary) {
		return discharge(id, doctorId, summary, null);
	}

	/**
	 * With a checklist (the discharge screen): "booked" needs a follow-up booking, and
	 * "at the pharmacy" a prescription written since they came in. Without one: a death
	 * ends the stay.
	 */
	@Transactional
	public WardViews.AdmissionView discharge(UUID id, UUID doctorId, String summary, WardViews.Checklist checklist) {
		Admission a = find(id);
		if (a.getStatus() != Admission.Status.ADMITTED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient is not on a ward.");
		}
		if (checklist != null) {
			UUID pid = a.getPatient().getId();
			if ("BOOKED".equals(checklist.followUp()) && jdbc.queryForObject("""
					SELECT count(*) FROM appointment WHERE patient_id = ? AND status IN ('PENDING', 'CONFIRMED')
					    AND appointment_date >= (now() AT TIME ZONE 'Africa/Lagos')::date
					""", Integer.class, pid) == 0) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"No follow-up is booked yet. Book it first, or choose \"Not needed\".");
			}
			if ("AT_PHARMACY".equals(checklist.meds()) && jdbc.queryForObject(
					"""
							SELECT count(*) FROM prescription WHERE patient_id = ? AND status <> 'CANCELLED' AND prescribed_at >= ?
							""",
					Integer.class, pid, a.getAdmittedAt()) == 0) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"No take-home prescription is written yet. Write it first, or choose \"None\".");
			}
			a.setDischargeMeds(checklist.meds());
			a.setDischargeFollowUp(checklist.followUp());
			a.setDischargeHome(checklist.home());
		}
		Bed b = beds.findWithLockById(a.getBedId()).orElseThrow();
		b.setState(Bed.State.CLEANING);
		a.setStatus(Admission.Status.DISCHARGED);
		a.setDischargedBy(doctorId);
		a.setDischargedAt(OffsetDateTime.now(clock));
		a.setDischargeSummary(summary.trim());
		// The nights not yet charged go on the bill now. A same-day stay is one night.
		chargeNights(a, a.getDischargedAt().atZoneSameInstant(ClockConfig.LAGOS).toLocalDate().minusDays(1));
		return view(a, false);
	}

	/**
	 * Just after midnight, each stay is charged for the night that has started: the
	 * family sees the bill grow day by day, not all at once when the patient goes home.
	 */
	@org.springframework.scheduling.annotation.Scheduled(cron = "0 5 0 * * *", zone = "Africa/Lagos")
	@Transactional
	public void chargeLastNight() {
		LocalDate lastNight = LocalDate.now(clock.withZone(ClockConfig.LAGOS)).minusDays(1);
		admissions.findByStatusOrderByRequestedAt(Admission.Status.ADMITTED).forEach(a -> chargeNights(a, lastNight));
	}

	/**
	 * One line per night, from the night they came in up to lastNight (at least the first
	 * night). Each night is charged once: running this again adds nothing.
	 */
	void chargeNights(Admission a, LocalDate lastNight) {
		LocalDate first = a.getAdmittedAt().atZoneSameInstant(ClockConfig.LAGOS).toLocalDate();
		LocalDate last = lastNight.isBefore(first) ? first : lastNight;
		Ward w = findWard(a.getWardId());
		for (LocalDate d = first; !d.isAfter(last); d = d.plusDays(1)) {
			UUID night = UUID
				.nameUUIDFromBytes(("night:" + a.getId() + ":" + d).getBytes(java.nio.charset.StandardCharsets.UTF_8));
			billing.charge(a.getPatient().getId(), Charge.Kind.BED_NIGHT, w.getCode(),
					w.getName() + ", night of " + d.getDayOfMonth() + " "
							+ d.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.UK),
					1, "ADMISSION_NIGHT", night);
		}
	}

	@Transactional(readOnly = true)
	public UUID patientOf(UUID admissionId) {
		return find(admissionId).getPatient().getId();
	}

	// ---- Helpers
	// ----------------------------------------------------------------------------

	private WardViews.AdmissionView view(Admission a, boolean withFreeBeds) {
		Ward w = findWard(a.getWardId());
		String bed = a.getBedId() == null ? null : beds.findById(a.getBedId()).map(Bed::getLabel).orElse(null);
		List<WardViews.BedChoice> free = !withFreeBeds ? List.of()
				: beds.findByWardIdOrderByPosition(a.getWardId())
					.stream()
					.filter(b -> b.getState() == Bed.State.FREE)
					.map(b -> new WardViews.BedChoice(b.getId(), b.getLabel()))
					.toList();
		return new WardViews.AdmissionView(a.getId(), summaries.of(a.getPatient()), w.getId(), w.getName(), bed,
				a.getStatus().name(), a.getReason(), lines(a.getCarePlan()), StaffNames.doctor(a.getRequestedBy()),
				a.getRequestedAt(), staffNames.of(a.getBedGivenBy()), a.getAdmittedAt(), day(a.getAdmittedAt()),
				staffNames.of(a.getDischargedBy()), a.getDischargedAt(), a.getDischargeSummary(), free,
				a.getDischargeMeds() == null ? null
						: new WardViews.Checklist(a.getDischargeMeds(), a.getDischargeFollowUp(), a.getDischargeHome()),
				a.getExpectedDischarge());
	}

	/**
	 * The doctor moves the expected day home as the stay goes. The bed forecast uses the
	 * new day from now on; forecasts already in the prediction log keep what they said
	 * then.
	 */
	@Transactional
	public WardViews.AdmissionView setExpectedHome(UUID id, java.time.LocalDate date) {
		Admission a = admissions.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that stay."));
		if (a.getStatus() != Admission.Status.REQUESTED && a.getStatus() != Admission.Status.ADMITTED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This stay has ended.");
		}
		if (date != null) {
			java.time.LocalDate today = java.time.LocalDate.now(clock.withZone(ClockConfig.LAGOS));
			if (date.isBefore(today) || date.isAfter(today.plusDays(365))) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"The expected day home should be from today to a year ahead.");
			}
		}
		a.setExpectedDischarge(date);
		return view(admissions.saveAndFlush(a), false);
	}

	private static WardViews.WardSummary summary(Ward w, List<Bed> list) {
		int occupied = count(list, Bed.State.OCCUPIED);
		int cleaning = count(list, Bed.State.CLEANING);
		int free = count(list, Bed.State.FREE);
		return new WardViews.WardSummary(w.getId(), w.getCode(), w.getName(), list.size(), occupied, cleaning, free,
				list.size() - occupied - cleaning - free);
	}

	private static int count(List<Bed> list, Bed.State state) {
		return (int) list.stream().filter(b -> b.getState() == state).count();
	}

	/** Day 1 is the day they came in, counted in Lagos. */
	private int day(OffsetDateTime admittedAt) {
		if (admittedAt == null) {
			return 0;
		}
		LocalDate in = admittedAt.atZoneSameInstant(ClockConfig.LAGOS).toLocalDate();
		return (int) ChronoUnit.DAYS.between(in, LocalDate.now(clock.withZone(ClockConfig.LAGOS))) + 1;
	}

	private static List<String> lines(String plan) {
		return plan == null ? List.of() : new ArrayList<>(Arrays.asList(plan.split("\n")));
	}

	private Ward findWard(UUID id) {
		return wards.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that ward."));
	}

	private Admission find(UUID id) {
		return admissions.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that admission."));
	}

}
