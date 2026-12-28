package com.hospitalManagement.demo.visits;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.appointment.Appointment;
import com.hospitalManagement.demo.appointment.AppointmentRepository;
import com.hospitalManagement.demo.appointment.AppointmentStatus;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.VisitViews.DeskRow;
import com.hospitalManagement.demo.visits.VisitViews.DoctorDay;
import com.hospitalManagement.demo.visits.VisitViews.NewReading;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;
import com.hospitalManagement.demo.visits.VisitViews.QueueItem;
import com.hospitalManagement.demo.visits.VisitViews.Reading;
import com.hospitalManagement.demo.visits.VisitViews.VisitDetail;

/**
 * The clinic floor for today, in Lagos time: who is booked, who has arrived, the queue
 * for vitals, and each doctor's day.
 */
@Service
public class VisitService {

	private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

	/** Still in the building and not finished. */
	private static final Set<Visit.Status> OPEN = EnumSet.of(Visit.Status.WAITING, Visit.Status.READY,
			Visit.Status.WITH_DOCTOR);

	private final VisitRepository visits;

	private final VitalSignsRepository vitals;

	private final AppointmentRepository appointments;

	private final DoctorRepository doctors;

	private final StaffNames staffNames;

	private final PatientSummaries summaries;

	private final PatientService patientService;

	private final BillingService billing;

	private final Clock clock;

	private final com.hospitalManagement.demo.models.PredictionLog predictions;

	public VisitService(VisitRepository visits, VitalSignsRepository vitals, AppointmentRepository appointments,
			DoctorRepository doctors, StaffNames staffNames, PatientSummaries summaries, PatientService patientService,
			BillingService billing, Clock clock, com.hospitalManagement.demo.models.PredictionLog predictions) {
		this.visits = visits;
		this.vitals = vitals;
		this.appointments = appointments;
		this.doctors = doctors;
		this.staffNames = staffNames;
		this.summaries = summaries;
		this.patientService = patientService;
		this.billing = billing;
		this.clock = clock;
		this.predictions = predictions;
	}

	// ---- Front desk -------------------------------------------------------------------

	/** Everyone booked today, whether or not they have arrived, then the walk-ins. */
	@Transactional(readOnly = true)
	public List<DeskRow> frontDesk() {
		List<Appointment> booked = appointments.findByAppointmentDateAndStatusNotOrderByAppointmentTime(today(),
				AppointmentStatus.CANCELLED);
		List<Visit> todays = visitsToday();
		Map<UUID, Visit> byAppointment = todays.stream()
			.filter(v -> v.getAppointment() != null)
			.collect(Collectors.toMap(v -> v.getAppointment().getId(), Function.identity()));
		Map<UUID, List<String>> allergyNames = allergyNames(patientIds(booked, todays));

		List<DeskRow> rows = new ArrayList<>();
		for (Appointment a : booked) {
			rows.add(row(a, byAppointment.get(a.getId()), allergyNames));
		}
		todays.stream()
			.filter(v -> v.getKind() == Visit.Kind.WALK_IN)
			.forEach(v -> rows.add(row(null, v, allergyNames)));
		return rows;
	}

	@Transactional
	public DeskRow checkIn(UUID appointmentId, UUID by) {
		Appointment a = appointments.findById(appointmentId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that booking."));
		if (!a.getAppointmentDate().equals(today())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "That booking is not for today.");
		}
		if (a.getStatus() == AppointmentStatus.CANCELLED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "That booking was cancelled.");
		}
		// Marked as missed, then they came after all: the booking counts as kept.
		if (a.getStatus() == AppointmentStatus.MISSED) {
			a.setStatus(AppointmentStatus.CONFIRMED);
			a.setMissedBy(null);
			a.setMissedAt(null);
		}
		// Checking in twice (two desks, a double tap) keeps the first arrival time.
		Visit v = visits.findByAppointmentId(appointmentId).orElseGet(() -> {
			Visit n = new Visit();
			n.setPatient(a.getPatient());
			n.setAppointment(a);
			n.setDoctor(a.getDoctor());
			n.setKind(Visit.Kind.BOOKED);
			n.setPriority(Visit.Priority.ROUTINE);
			n.setReason(a.getReason());
			n.setStatus(Visit.Status.WAITING);
			n.setArrivedAt(now());
			n.setCheckedInBy(by);
			visits.save(n);
			billing.charge(a.getPatient().getId(), Charge.Kind.VISIT, "CLINIC", "Clinic visit", 1, "VISIT", n.getId());
			return n;
		});
		return row(a, v, allergyNames(Set.of(a.getPatient().getId())));
	}

	@Transactional
	public DeskRow walkIn(VisitViews.WalkIn in, UUID by) {
		String name = in.name().trim().replaceAll("\\s+", " ");
		int space = name.lastIndexOf(' ');
		String first = space > 0 ? name.substring(0, space) : name;
		String last = space > 0 ? name.substring(space + 1) : "";
		String phone = in.phone() == null || in.phone().isBlank() ? null : in.phone().replaceAll("\\s", "");
		Patient p = patientService.createWalkIn(first, last, phone);

		Visit v = new Visit();
		v.setPatient(p);
		v.setKind(Visit.Kind.WALK_IN);
		v.setPriority(in.priority());
		v.setReason(in.reason() == null || in.reason().isBlank() ? null : in.reason().trim());
		v.setStatus(Visit.Status.WAITING);
		v.setArrivedAt(now());
		v.setCheckedInBy(by);
		visits.save(v);
		billing.charge(p.getId(), Charge.Kind.VISIT, "CLINIC", "Clinic visit", 1, "VISIT", v.getId());
		return row(null, v, Map.of());
	}

	/**
	 * The patient did not come. Only after the booking time, and only if they were not
	 * checked in. Checking them in later puts the booking back.
	 */
	@Transactional
	public DeskRow markMissed(UUID appointmentId, UUID by) {
		Appointment a = appointments.findById(appointmentId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that booking."));
		if (a.getStatus() == AppointmentStatus.MISSED) {
			return row(a, null, allergyNames(Set.of(a.getPatient().getId())));
		}
		if (a.getStatus() != AppointmentStatus.PENDING && a.getStatus() != AppointmentStatus.CONFIRMED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Only an open booking can be marked as missed.");
		}
		if (visits.findByAppointmentId(appointmentId).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient was checked in.");
		}
		java.time.LocalDateTime starts = a.getAppointmentDate().atTime(a.getAppointmentTime());
		if (starts.isAfter(java.time.LocalDateTime.now(clock.withZone(ClockConfig.LAGOS)))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The booking time has not come yet.");
		}
		a.setStatus(AppointmentStatus.MISSED);
		a.setMissedBy(by);
		a.setMissedAt(now());
		return row(a, null, allergyNames(Set.of(a.getPatient().getId())));
	}

	// ---- Vitals
	// -------------------------------------------------------------------------

	/**
	 * Waiting for vitals or the doctor: "See first" at the top, then "Soon", then by
	 * arrival.
	 */
	@Transactional(readOnly = true)
	public List<QueueItem> queue() {
		List<Visit> open = visits.findByArrivedAtBetweenAndStatusIn(startOfToday(), startOfToday().plusDays(1), OPEN);
		open.sort(Comparator.comparing((Visit v) -> -v.getPriority().ordinal()).thenComparing(Visit::getArrivedAt));
		Map<UUID, VitalSigns> latest = latestByVisit(open.stream().map(Visit::getId).toList());
		Map<UUID, List<String>> allergyNames = allergyNames(patientIds(List.of(), open));
		return open.stream().map(v -> {
			PatientSummary p = summary(v.getPatient(), allergyNames);
			VitalSigns last = latest.get(v.getId());
			return new QueueItem(v.getId(), p, doctorName(v.getDoctor()), appointmentTime(v), v.getReason(),
					v.getPriority().name(), v.getStatus().name(), v.getArrivedAt(), last != null,
					last == null ? null : News2.score(last, p.age()));
		}).toList();
	}

	@Transactional(readOnly = true)
	public VisitDetail detail(UUID visitId) {
		return detail(find(visitId));
	}

	@Transactional
	public VisitDetail recordVitals(UUID visitId, NewReading r, UUID by) {
		Visit v = find(visitId);
		if (v.getStatus() == Visit.Status.DONE || v.getStatus() == Visit.Status.LEFT) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This visit has finished. Start a new one to add readings.");
		}
		if (r.systolic() != null && r.diastolic() != null && r.diastolic() >= r.systolic()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"The lower blood pressure number should be smaller than the top one.");
		}
		VitalSigns s = new VitalSigns();
		s.setVisitId(v.getId());
		s.setPatientId(v.getPatient().getId());
		s.setSystolic(r.systolic());
		s.setDiastolic(r.diastolic());
		s.setPulse(r.pulse());
		s.setTemperature(r.temperature());
		s.setSpo2(r.spo2());
		s.setRespRate(r.respRate());
		s.setOnOxygen(r.onOxygen());
		s.setConsciousness(r.consciousness());
		s.setWeightKg(r.weightKg());
		s.setNote(r.note() == null || r.note().isBlank() ? null : r.note().trim());
		s.setSent(r.send());
		s.setRecordedBy(by);
		s.setRecordedAt(now());
		vitals.save(s);
		predictions.news2(s, News2.score(s, PatientSummaries.summary(v.getPatient(), Map.of()).age()));
		if (r.send() && v.getStatus() == Visit.Status.WAITING) {
			v.setStatus(Visit.Status.READY);
		}
		return detail(v);
	}

	// ---- The doctor's day
	// --------------------------------------------------------------

	@Transactional(readOnly = true)
	public DoctorDay doctorDay(UUID doctorId) {
		Doctor me = doctors.findById(doctorId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Only doctors have a day list."));
		List<Appointment> mine = appointments
			.findByAppointmentDateAndStatusNotOrderByAppointmentTime(today(), AppointmentStatus.CANCELLED)
			.stream()
			.filter(a -> a.getDoctor().getId().equals(doctorId) && a.getStatus() != AppointmentStatus.MISSED)
			.toList();
		List<Visit> todays = visitsToday();
		Map<UUID, Visit> byAppointment = todays.stream()
			.filter(v -> v.getAppointment() != null)
			.collect(Collectors.toMap(v -> v.getAppointment().getId(), Function.identity()));
		Map<UUID, List<String>> allergyNames = allergyNames(patientIds(mine, todays));
		Map<UUID, VitalSigns> latest = latestByVisit(todays.stream().map(Visit::getId).toList());

		Visit withYou = todays.stream()
			.filter(v -> v.getStatus() == Visit.Status.WITH_DOCTOR && v.getDoctor() != null
					&& v.getDoctor().getId().equals(doctorId))
			.findFirst()
			.orElse(null);

		List<DeskRow> upNext = new ArrayList<>();
		for (Appointment a : mine) {
			Visit v = byAppointment.get(a.getId());
			if (v != null && (v == withYou || !OPEN.contains(v.getStatus()))) {
				continue;
			}
			upNext.add(row(a, v, allergyNames, latest));
		}
		// Walk-ins nobody has taken yet, "See first" ones before the bookings.
		todays.stream()
			.filter(v -> v.getKind() == Visit.Kind.WALK_IN && v.getDoctor() == null && OPEN.contains(v.getStatus()))
			.forEach(v -> {
				if (v.getPriority() == Visit.Priority.FIRST) {
					upNext.add(0, row(null, v, allergyNames, latest));
				}
				else {
					upNext.add(row(null, v, allergyNames, latest));
				}
			});
		return new DoctorDay(doctorName(me), withYou == null ? null : detail(withYou), upNext, upNext.size());
	}

	/**
	 * The doctor calls the patient in. One patient at a time: the previous one is
	 * finished first.
	 */
	@Transactional
	public VisitDetail start(UUID visitId, UUID doctorId) {
		Visit v = find(visitId);
		if (!OPEN.contains(v.getStatus())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This visit has already finished.");
		}
		if (v.getDoctor() != null && !v.getDoctor().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Another doctor is seeing this patient.");
		}
		boolean busy = visitsToday().stream()
			.anyMatch(o -> o != v && o.getStatus() == Visit.Status.WITH_DOCTOR && o.getDoctor() != null
					&& o.getDoctor().getId().equals(doctorId));
		if (busy) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Finish the patient with you first.");
		}
		v.setDoctor(doctors.getReferenceById(doctorId));
		v.setStatus(Visit.Status.WITH_DOCTOR);
		v.setSeenAt(now());
		return detail(v);
	}

	@Transactional
	public VisitDetail finish(UUID visitId, UUID doctorId) {
		Visit v = find(visitId);
		if (v.getStatus() != Visit.Status.WITH_DOCTOR || v.getDoctor() == null
				|| !v.getDoctor().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient is not with you.");
		}
		v.setStatus(Visit.Status.DONE);
		v.setFinishedAt(now());
		if (v.getAppointment() != null) {
			v.getAppointment().setStatus(AppointmentStatus.COMPLETED);
		}
		return detail(v);
	}

	/** For the audit log: which patient a visit belongs to. */
	@Transactional(readOnly = true)
	public UUID patientOf(UUID visitId) {
		return find(visitId).getPatient().getId();
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private Visit find(UUID id) {
		return visits.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that visit."));
	}

	private VisitDetail detail(Visit v) {
		Map<UUID, List<String>> allergyNames = allergyNames(Set.of(v.getPatient().getId()));
		PatientSummary p = summary(v.getPatient(), allergyNames);
		List<VitalSigns> lastTwo = vitals.findFirst2ByVisitIdOrderByRecordedAtDesc(v.getId());
		Reading reading = lastTwo.isEmpty() ? null
				: reading(lastTwo.get(0), lastTwo.size() > 1 ? lastTwo.get(1) : null, p.age());
		return new VisitDetail(v.getId(), p, doctorName(v.getDoctor()), appointmentTime(v), v.getReason(),
				v.getKind().name(), v.getPriority().name(), v.getStatus().name(), v.getArrivedAt(), v.getSeenAt(),
				reading);
	}

	private Reading reading(VitalSigns s, VitalSigns before, Integer age) {
		News2.Result news2 = News2.score(s, age);
		Integer previous = before == null ? null : News2.score(before, age).score();
		return new Reading(s.getSystolic(), s.getDiastolic(), s.getPulse(), s.getTemperature(), s.getSpo2(),
				s.getRespRate(), s.getOnOxygen(), s.getConsciousness(), s.getWeightKg(), s.getNote(), s.isSent(),
				s.getRecordedAt(), staffNames.of(s.getRecordedBy()), news2, previous);
	}

	/** The latest reading of each visit. */
	private Map<UUID, VitalSigns> latestByVisit(List<UUID> visitIds) {
		if (visitIds.isEmpty()) {
			return Map.of();
		}
		return vitals.findByVisitIdIn(visitIds)
			.stream()
			.collect(Collectors.toMap(VitalSigns::getVisitId, Function.identity(),
					(a, b) -> a.getRecordedAt().isAfter(b.getRecordedAt()) ? a : b));
	}

	private DeskRow row(Appointment a, Visit v, Map<UUID, List<String>> allergyNames) {
		return row(a, v, allergyNames, Map.of());
	}

	private DeskRow row(Appointment a, Visit v, Map<UUID, List<String>> allergyNames, Map<UUID, VitalSigns> latest) {
		Patient p = v != null ? v.getPatient() : a.getPatient();
		Doctor d = v != null && v.getDoctor() != null ? v.getDoctor() : a != null ? a.getDoctor() : null;
		PatientSummary summary = summary(p, allergyNames);
		VitalSigns last = v == null ? null : latest.get(v.getId());
		return new DeskRow(a == null ? null : a.getId(), v == null ? null : v.getId(),
				a == null ? null : a.getAppointmentTime().format(HH_MM), summary, doctorName(d),
				v == null ? Visit.Kind.BOOKED.name() : v.getKind().name(),
				v == null ? Visit.Priority.ROUTINE.name() : v.getPriority().name(),
				v != null ? v.getStatus().name() : a.getStatus() == AppointmentStatus.MISSED ? "MISSED" : "NOT_ARRIVED",
				v == null ? null : v.getArrivedAt(), v != null ? v.getReason() : a.getReason(),
				last == null ? null : News2.score(last, summary.age()));
	}

	private static PatientSummary summary(Patient p, Map<UUID, List<String>> allergyNames) {
		return PatientSummaries.summary(p, allergyNames);
	}

	private Map<UUID, List<String>> allergyNames(Set<UUID> patientIds) {
		return summaries.allergyNames(patientIds);
	}

	private static Set<UUID> patientIds(List<Appointment> booked, List<Visit> todays) {
		Set<UUID> ids = new HashSet<>();
		booked.forEach(a -> ids.add(a.getPatient().getId()));
		todays.forEach(v -> ids.add(v.getPatient().getId()));
		return ids;
	}

	private static String appointmentTime(Visit v) {
		return v.getAppointment() == null ? null : v.getAppointment().getAppointmentTime().format(HH_MM);
	}

	static String doctorName(Doctor d) {
		return StaffNames.doctor(d);
	}

	private List<Visit> visitsToday() {
		return visits.findByArrivedAtBetweenOrderByArrivedAt(startOfToday(), startOfToday().plusDays(1));
	}

	private LocalDate today() {
		return LocalDate.now(clock);
	}

	private OffsetDateTime startOfToday() {
		return today().atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
	}

	private OffsetDateTime now() {
		return OffsetDateTime.now(clock);
	}

}
