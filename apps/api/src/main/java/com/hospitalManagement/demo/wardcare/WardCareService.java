package com.hospitalManagement.demo.wardcare;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.pharmacy.CupboardService;
import com.hospitalManagement.demo.pharmacy.HoldLog;
import com.hospitalManagement.demo.pharmacy.Medicine;
import com.hospitalManagement.demo.pharmacy.MedicineRepository;
import com.hospitalManagement.demo.pharmacy.PharmacyService;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.News2;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;
import com.hospitalManagement.demo.visits.VitalSigns;
import com.hospitalManagement.demo.visits.VitalSignsRepository;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Care on the ward: obs, the doctor's medicine orders, the nurse's rounds, handover notes
 * and the team's tasks. Times are Lagos time. Ward doses are not taken from pharmacy
 * stock: the ward's own cupboard is not tracked yet.
 */
@Service
public class WardCareService {

	public enum DoseStatus {

		GIVEN, HELD, REFUSED

	}

	public record Obs(UUID id, OffsetDateTime at, Integer systolic, Integer diastolic, Integer pulse,
			java.math.BigDecimal temperature, Integer spo2, Integer respRate, Boolean onOxygen, String consciousness,
			java.math.BigDecimal weightKg, String note, String recordedBy, News2.Result news2) {
	}

	/** Hours between sets of obs that a doctor or nurse may choose. */
	public static final List<Integer> OBS_EVERY = List.of(1, 2, 4, 6, 8, 12, 24);

	public record ObsEvery(Integer everyHours) {
	}

	/**
	 * A ward medicine. Fixed times, or "as needed" (prn) with the doctor's own shortest
	 * gap and most in 24 hours; unitsPerDose is how many tablets or vials one dose takes
	 * from the cupboard.
	 */
	public record NewOrder(@NotNull UUID medicineId, @NotBlank @Size(max = 40) String dose,
			@NotBlank @Size(max = 40) String route,
			@Size(max = 8) List<@Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d", message = "use HH:MM") String> times,
			@Size(max = 120) String why, @Size(max = 200) String checkFirst, Boolean prn,
			@Min(1) @Max(72) Integer prnEveryHours, @Min(1) @Max(24) Integer prnMaxADay,
			@Min(1) @Max(20) Integer unitsPerDose) {
	}

	public record Order(UUID id, UUID admissionId, UUID medicineId, String medicine, String dose, String route,
			List<String> times, String why, String checkFirst, String orderedBy, OffsetDateTime orderedAt,
			String stoppedBy, OffsetDateTime stoppedAt, boolean prn, Integer prnEveryHours, Integer prnMaxADay,
			int unitsPerDose) {
	}

	/** An as-needed dose: what it was given for, after the wristband check. */
	public record NewPrnDose(@NotBlank @Size(max = 300) String reason, boolean bandChecked) {
	}

	/**
	 * One as-needed medicine on the ward and where it stands against the doctor's limits.
	 */
	public record PrnLine(UUID orderId, UUID admissionId, String bed, PatientSummary patient, String medicine,
			String dose, String route, String why, String checkFirst, int everyHours, int maxADay, int givenLast24h,
			OffsetDateTime lastGivenAt, String lastGivenBy, String lastReason, OffsetDateTime nextFrom) {
	}

	public record Dose(UUID orderId, String medicine, String dose, String route, String why, String checkFirst,
			String time, OffsetDateTime dueAt, String status, String reason, String doneBy, OffsetDateTime doneAt) {
	}

	public record RoundPatient(UUID admissionId, String bed, PatientSummary patient, List<Dose> doses) {
	}

	public record Round(UUID wardId, LocalDate day, List<String> times, String time, int due, int done,
			List<RoundPatient> patients) {
	}

	public record NewDose(@NotNull @Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d") String time,
			@NotNull DoseStatus status, @Size(max = 300) String reason, boolean bandChecked) {
	}

	public record Note(@Size(max = 300) String about, @Size(max = 500) String changed, @Size(max = 300) String watch) {
	}

	public record HandoverPatient(UUID admissionId, String bed, PatientSummary patient, String about, String changed,
			String watch, String writtenBy, OffsetDateTime writtenAt, Integer lastNews2, OffsetDateTime lastObsAt,
			Integer obsEveryHours, String obsEverySetBy, OffsetDateTime obsDueAt) {
	}

	public record Task(UUID id, UUID wardId, UUID patientId, String patient, String what, OffsetDateTime dueAt,
			String createdBy, OffsetDateTime createdAt, String doneBy, OffsetDateTime doneAt) {
	}

	public record NewTask(@NotBlank @Size(max = 200) String what, UUID wardId, UUID patientId, OffsetDateTime dueAt) {
	}

	public record WardLine(UUID wardId, String name, int beds, int inUse) {
	}

	public record WithDoctor(UUID visitId, String patient, String doctor, OffsetDateTime since) {
	}

	public record Shift(int waitingForVitals, Integer longestWaitMinutes, List<WithDoctor> withDoctor,
			List<WardLine> wards, String nextRound, int dosesInNextRound, int openTasks, List<Task> nextTasks) {
	}

	private final JdbcTemplate jdbc;

	private final VitalSignsRepository vitals;

	private final PatientRepository patients;

	private final PatientSummaries summaries;

	private final MedicineRepository medicines;

	private final HoldLog holds;

	private final StaffNames staffNames;

	private final Clock clock;

	private final CupboardService cupboard;

	public WardCareService(JdbcTemplate jdbc, VitalSignsRepository vitals, PatientRepository patients,
			PatientSummaries summaries, MedicineRepository medicines, HoldLog holds, StaffNames staffNames, Clock clock,
			CupboardService cupboard) {
		this.cupboard = cupboard;
		this.jdbc = jdbc;
		this.vitals = vitals;
		this.patients = patients;
		this.summaries = summaries;
		this.medicines = medicines;
		this.holds = holds;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	// ---- Ward obs
	// ----------------------------------------------------------------------------

	/**
	 * A set of obs for a patient in a bed, scored with NEWS2. Not logged as a NEWS2
	 * guess: the check of those guesses ("admitted within two days") does not fit someone
	 * already admitted.
	 */
	@Transactional
	public Obs recordObs(UUID admissionId, VisitViews.NewReading r, UUID by) {
		UUID patientId = admitted(admissionId);
		if (r.systolic() != null && r.diastolic() != null && r.diastolic() >= r.systolic()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"The lower blood pressure number should be smaller than the top one.");
		}
		VitalSigns s = new VitalSigns();
		s.setAdmissionId(admissionId);
		s.setPatientId(patientId);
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
		s.setSent(true);
		s.setRecordedBy(by);
		s.setRecordedAt(OffsetDateTime.now(clock));
		vitals.save(s);
		return obs(s, age(patientId));
	}

	/** Sets how often obs are due for this stay, or clears it with null. */
	public void setObsEvery(UUID admissionId, Integer hours, UUID by) {
		admitted(admissionId);
		if (hours != null && !OBS_EVERY.contains(hours)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick every 1, 2, 4, 6, 8, 12 or 24 hours.");
		}
		jdbc.update("UPDATE admission SET obs_every_hours = ?, obs_every_set_by = ?, obs_every_set_at = ? WHERE id = ?",
				hours, hours == null ? null : by, hours == null ? null : OffsetDateTime.now(clock), admissionId);
	}

	public List<Obs> obs(UUID admissionId) {
		UUID patientId = patientOf(admissionId);
		Integer age = age(patientId);
		List<UUID> ids = jdbc.queryForList(
				"SELECT id FROM vital_signs WHERE admission_id = ? ORDER BY recorded_at DESC LIMIT 50", UUID.class,
				admissionId);
		return vitals.findAllById(ids)
			.stream()
			.sorted((a, b) -> b.getRecordedAt().compareTo(a.getRecordedAt()))
			.map(v -> obs(v, age))
			.toList();
	}

	// ---- Medicine orders
	// -------------------------------------------------------------------

	@Transactional
	public Order order(UUID admissionId, NewOrder in, UUID doctorId) {
		UUID patientId = admitted(admissionId);
		Medicine m = medicines.findById(in.medicineId())
			.filter(Medicine::isActive)
			.orElseThrow(
					() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "That medicine is not on our list."));
		Patient p = patients.findById(patientId).orElseThrow();
		List<String> allergies = summaries.allergyNames(Set.of(patientId)).getOrDefault(patientId, List.of());
		String clash = PharmacyService.clash(m, allergies, p.getFirstName());
		if (clash != null) {
			holds.record(patientId, doctorId, m.getId(), clash);
			throw new ResponseStatusException(HttpStatus.CONFLICT, clash);
		}
		Integer same = jdbc.queryForObject(
				"SELECT count(*) FROM ward_med_order WHERE admission_id = ? AND medicine_id = ? AND stopped_at IS NULL",
				Integer.class, admissionId, in.medicineId());
		if (same != null && same > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This medicine is already ordered for this stay. Stop that order to change it.");
		}
		boolean prn = Boolean.TRUE.equals(in.prn());
		TreeSet<String> times = new TreeSet<>(in.times() == null ? List.of() : in.times());
		if (prn && (!times.isEmpty() || in.prnEveryHours() == null || in.prnMaxADay() == null)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"An as-needed medicine has no fixed times. Say the shortest gap between doses and the most in 24 hours.");
		}
		if (!prn && times.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick at least one time, or make it as needed.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO ward_med_order (id, admission_id, medicine_id, dose, route, times, why, check_first, ordered_by,
						    ordered_at, prn, prn_every_hours, prn_max_a_day, units_per_dose)
						VALUES (?, ?, ?, ?, ?, ?::varchar(5)[], ?, ?, ?, ?, ?, ?, ?, ?)
						""",
				id, admissionId, in.medicineId(), in.dose().trim(), in.route().trim(),
				"{" + String.join(",", times) + "}", blank(in.why()), blank(in.checkFirst()), doctorId,
				OffsetDateTime.now(clock), prn, prn ? in.prnEveryHours() : null, prn ? in.prnMaxADay() : null,
				in.unitsPerDose() == null ? 1 : in.unitsPerDose());
		return orders("WHERE o.id = ?", id).get(0);
	}

	@Transactional
	public Order stop(UUID orderId, UUID doctorId) {
		if (jdbc.update("UPDATE ward_med_order SET stopped_by = ?, stopped_at = ? WHERE id = ? AND stopped_at IS NULL",
				doctorId, OffsetDateTime.now(clock), orderId) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This order is already stopped, or does not exist.");
		}
		return orders("WHERE o.id = ?", orderId).get(0);
	}

	public List<Order> ordersFor(UUID admissionId) {
		patientOf(admissionId);
		return orders("WHERE o.admission_id = ? ORDER BY o.stopped_at NULLS FIRST, m.name", admissionId);
	}

	// ---- The round
	// --------------------------------------------------------------------------

	/**
	 * Today's doses on a ward at one round time. With no time asked for, the round shown
	 * is the earliest one today that still has doses with nothing recorded, or the last
	 * one.
	 */
	public Round round(UUID wardId, String time) {
		LocalDate day = today();
		List<Order> active = orders("""
				JOIN admission a ON a.id = o.admission_id
				WHERE a.ward_id = ? AND a.status = 'ADMITTED' AND o.stopped_at IS NULL
				ORDER BY m.name
				""", wardId);
		TreeSet<String> times = new TreeSet<>();
		active.forEach(o -> times.addAll(o.times()));
		Map<UUID, Map<String, Object[]>> recorded = recorded(active.stream().map(Order::id).toList(), day);
		String chosen = time;
		if (chosen == null) {
			chosen = times.stream()
				.filter(t -> active.stream()
					.anyMatch(o -> o.times().contains(t) && !recorded.getOrDefault(o.id(), Map.of()).containsKey(t)))
				.findFirst()
				.orElse(times.isEmpty() ? null : times.last());
		}
		Map<UUID, RoundPatient> byStay = new LinkedHashMap<>();
		int due = 0;
		int done = 0;
		if (chosen != null) {
			Map<UUID, String[]> stays = new LinkedHashMap<>();
			jdbc.query("""
					SELECT a.id, b.label, a.patient_id FROM admission a LEFT JOIN bed b ON b.id = a.bed_id
					WHERE a.ward_id = ? AND a.status = 'ADMITTED' ORDER BY b.position
					""", rs -> {
				stays.put(rs.getObject(1, UUID.class), new String[] { rs.getString(2), rs.getString(3) });
			}, wardId);
			var people = summaries
				.of(patients.findAllById(stays.values().stream().map(s -> UUID.fromString(s[1])).toList()));
			for (var e : stays.entrySet()) {
				List<Dose> doses = new ArrayList<>();
				for (Order o : active) {
					if (o.admissionId().equals(e.getKey()) && o.times().contains(chosen)) {
						Object[] r = recorded.getOrDefault(o.id(), Map.of()).get(chosen);
						doses.add(new Dose(o.id(), o.medicine(), o.dose(), o.route(), o.why(), o.checkFirst(), chosen,
								dueAt(day, chosen), r == null ? null : (String) r[0], r == null ? null : (String) r[1],
								r == null ? null : staffNames.of((UUID) r[2]),
								r == null ? null : (OffsetDateTime) r[3]));
					}
				}
				if (!doses.isEmpty()) {
					due += doses.size();
					done += (int) doses.stream().filter(d -> d.status() != null).count();
					byStay.put(e.getKey(), new RoundPatient(e.getKey(), e.getValue()[0],
							people.get(UUID.fromString(e.getValue()[1])), doses));
				}
			}
		}
		return new Round(wardId, day, List.copyOf(times), chosen, due, done, List.copyOf(byStay.values()));
	}

	/**
	 * One dose, once. GIVEN needs the wristband checked; HELD and REFUSED need a reason.
	 */
	@Transactional
	public Dose recordDose(UUID orderId, NewDose in, UUID nurseId) {
		List<Order> found = orders("WHERE o.id = ?", orderId);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that order.");
		}
		Order o = found.get(0);
		admitted(o.admissionId());
		if (o.stoppedAt() != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The doctor stopped this order.");
		}
		if (o.prn()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"This medicine is as needed: record it from the as-needed list.");
		}
		if (!o.times().contains(in.time())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This medicine is not due at " + in.time() + ".");
		}
		if (in.status() == DoseStatus.GIVEN && !in.bandChecked()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Check the wristband first: right person, then give.");
		}
		String reason = blank(in.reason());
		if (in.status() != DoseStatus.GIVEN && reason == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Say why it was not given.");
		}
		OffsetDateTime due = dueAt(today(), in.time());
		Integer already = jdbc.queryForObject("SELECT count(*) FROM ward_dose WHERE order_id = ? AND due_at = ?",
				Integer.class, orderId, due);
		if (already != null && already > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This dose is already recorded.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		UUID doseId = UUID.randomUUID();
		jdbc.update("""
				INSERT INTO ward_dose (id, order_id, due_at, status, reason, band_checked, done_by, done_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				""", doseId, orderId, due, in.status().name(), reason, in.bandChecked(), nurseId, now);
		if (in.status() == DoseStatus.GIVEN) {
			cupboard.given(wardOf(o.admissionId()), o.medicineId(), o.unitsPerDose(), doseId, nurseId);
		}
		return new Dose(o.id(), o.medicine(), o.dose(), o.route(), o.why(), o.checkFirst(), in.time(), due,
				in.status().name(), reason, staffNames.of(nurseId), now);
	}

	// ---- As needed (PRN)
	// ---------------------------------------------------------------------

	/** The as-needed medicines on a ward, each with when the next dose may be given. */
	public List<PrnLine> prn(UUID wardId) {
		List<Order> active = orders("""
				JOIN admission a ON a.id = o.admission_id
				WHERE a.ward_id = ? AND a.status = 'ADMITTED' AND o.stopped_at IS NULL AND o.prn
				ORDER BY m.name
				""", wardId);
		if (active.isEmpty()) {
			return List.of();
		}
		Map<UUID, Object[]> stays = new LinkedHashMap<>();
		jdbc.query(
				"SELECT a.id, b.label, a.patient_id FROM admission a LEFT JOIN bed b ON b.id = a.bed_id WHERE a.ward_id = ?",
				rs -> {
					stays.put(rs.getObject(1, UUID.class),
							new Object[] { rs.getString(2), rs.getObject(3, UUID.class) });
				}, wardId);
		var people = summaries.of(patients
			.findAllById(active.stream().map(o -> (UUID) stays.get(o.admissionId())[1]).distinct().toList()));
		List<PrnLine> out = new ArrayList<>();
		for (Order o : active) {
			Object[] stay = stays.get(o.admissionId());
			out.add(prnLine(o, (String) stay[0], people.get((UUID) stay[1])));
		}
		out.sort(java.util.Comparator.comparing(PrnLine::bed, java.util.Comparator.nullsLast(String::compareTo)));
		return out;
	}

	/**
	 * Gives one as-needed dose. It goes ahead only within the doctor's order: the
	 * shortest gap since the last dose, and no more than the most in 24 hours. Past
	 * either, the doctor is asked.
	 */
	@Transactional
	public PrnLine givePrn(UUID orderId, NewPrnDose in, UUID nurseId) {
		jdbc.queryForList("SELECT id FROM ward_med_order WHERE id = ? FOR UPDATE", UUID.class, orderId);
		List<Order> found = orders("WHERE o.id = ?", orderId);
		if (found.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that order.");
		}
		Order o = found.get(0);
		UUID patientId = admitted(o.admissionId());
		if (!o.prn()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"This medicine has fixed times: give it on the round.");
		}
		if (o.stoppedAt() != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The doctor stopped this order.");
		}
		if (!in.bandChecked()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Check the wristband first: right person, then give.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		PrnLine before = prnLine(o, null, null);
		if (before.givenLast24h() >= before.maxADay()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, before.givenLast24h()
					+ " given in the last 24 hours, the most the doctor's order allows. The next one can be from "
					+ clock(before.nextFrom()) + ". Ask the doctor if it is needed sooner.");
		}
		if (before.nextFrom() != null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"The last dose was at " + clock(before.lastGivenAt())
							+ ". The doctor's order allows the next one from " + clock(before.nextFrom())
							+ ". Ask the doctor if it is needed sooner.");
		}
		UUID doseId = UUID.randomUUID();
		jdbc.update("""
				INSERT INTO ward_dose (id, order_id, due_at, status, reason, band_checked, done_by, done_at)
				VALUES (?, ?, ?, 'GIVEN', ?, true, ?, ?)
				""", doseId, orderId, now, in.reason().trim(), nurseId, now);
		cupboard.given(wardOf(o.admissionId()), o.medicineId(), o.unitsPerDose(), doseId, nurseId);
		return prnLine(o, null, summaries.of(List.of(patients.findById(patientId).orElseThrow())).get(patientId));
	}

	private PrnLine prnLine(Order o, String bed, PatientSummary patient) {
		OffsetDateTime now = OffsetDateTime.now(clock);
		List<Object[]> given = jdbc.query("""
				SELECT done_at, done_by, reason FROM ward_dose WHERE order_id = ? AND status = 'GIVEN' AND done_at > ?
				ORDER BY done_at DESC
				""", (rs, i) -> new Object[] { rs.getObject(1, OffsetDateTime.class), rs.getObject(2, UUID.class),
				rs.getString(3) }, o.id(), now.minusHours(24));
		Object[] last = given.isEmpty() ? null : given.get(0);
		OffsetDateTime lastAt = last == null ? null : (OffsetDateTime) last[0];
		OffsetDateTime next = lastAt == null ? null : lastAt.plusHours(o.prnEveryHours());
		if (given.size() >= o.prnMaxADay()) {
			// The oldest of the doses in the window has to fall out of the 24 hours
			// first.
			OffsetDateTime outOfWindow = ((OffsetDateTime) given.get(o.prnMaxADay() - 1)[0]).plusHours(24);
			next = next == null || outOfWindow.isAfter(next) ? outOfWindow : next;
		}
		return new PrnLine(o.id(), o.admissionId(), bed, patient, o.medicine(), o.dose(), o.route(), o.why(),
				o.checkFirst(), o.prnEveryHours(), o.prnMaxADay(), given.size(), lastAt,
				last == null ? null : staffNames.of((UUID) last[1]), last == null ? null : (String) last[2],
				next != null && next.isAfter(now) ? next : null);
	}

	/** "14:05", or "14:05 on 29 Dec" when it is not today. */
	private String clock(OffsetDateTime at) {
		var local = at.atZoneSameInstant(ClockConfig.LAGOS);
		String time = local.toLocalTime().withSecond(0).withNano(0).toString();
		return local.toLocalDate().equals(today()) ? time : time + " on " + local.getDayOfMonth() + " "
				+ local.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.UK);
	}

	private UUID wardOf(UUID admissionId) {
		return jdbc.queryForObject("SELECT ward_id FROM admission WHERE id = ?", UUID.class, admissionId);
	}

	// ---- Handover
	// ---------------------------------------------------------------------------

	public List<HandoverPatient> handover(UUID wardId) {
		List<Object[]> rows = jdbc.query(
				"""
						SELECT a.id, b.label, a.patient_id, n.about, n.changed, n.watch, n.written_by, n.written_at,
						    a.obs_every_hours, a.obs_every_set_by, a.admitted_at
						FROM admission a LEFT JOIN bed b ON b.id = a.bed_id
						LEFT JOIN LATERAL (SELECT * FROM handover_note h WHERE h.admission_id = a.id ORDER BY h.written_at DESC LIMIT 1) n ON true
						WHERE a.ward_id = ? AND a.status = 'ADMITTED' ORDER BY b.position
						""",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class),
						rs.getString(4), rs.getString(5), rs.getString(6), rs.getObject(7, UUID.class),
						rs.getObject(8, OffsetDateTime.class), (Integer) rs.getObject(9), rs.getObject(10, UUID.class),
						rs.getObject(11, OffsetDateTime.class) },
				wardId);
		var people = summaries.of(patients.findAllById(rows.stream().map(r -> (UUID) r[2]).toList()));
		return rows.stream().map(r -> {
			PatientSummary p = people.get((UUID) r[2]);
			List<UUID> last = jdbc.queryForList(
					"SELECT id FROM vital_signs WHERE admission_id = ? ORDER BY recorded_at DESC LIMIT 1", UUID.class,
					r[0]);
			Integer score = null;
			OffsetDateTime at = null;
			if (!last.isEmpty()) {
				VitalSigns v = vitals.findById(last.get(0)).orElseThrow();
				score = News2.score(v, p.age()).score();
				at = v.getRecordedAt();
			}
			Integer every = r[8] == null ? null : ((Number) r[8]).intValue();
			OffsetDateTime from = at != null ? at : (OffsetDateTime) r[10];
			OffsetDateTime dueAt = every == null || from == null ? null : from.plusHours(every);
			return new HandoverPatient((UUID) r[0], (String) r[1], p, (String) r[3], (String) r[4], (String) r[5],
					staffNames.of((UUID) r[6]), (OffsetDateTime) r[7], score, at, every, staffNames.of((UUID) r[9]),
					dueAt);
		}).toList();
	}

	@Transactional
	public HandoverPatient writeNote(UUID admissionId, Note in, UUID by) {
		admitted(admissionId);
		if (blank(in.about()) == null && blank(in.changed()) == null && blank(in.watch()) == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write at least one line.");
		}
		jdbc.update("""
				INSERT INTO handover_note (id, admission_id, about, changed, watch, written_by, written_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				""", UUID.randomUUID(), admissionId, blank(in.about()), blank(in.changed()), blank(in.watch()), by,
				OffsetDateTime.now(clock));
		UUID ward = jdbc.queryForObject("SELECT ward_id FROM admission WHERE id = ?", UUID.class, admissionId);
		return handover(ward).stream().filter(h -> h.admissionId().equals(admissionId)).findFirst().orElseThrow();
	}

	// ---- Tasks
	// -----------------------------------------------------------------------------

	/** Open tasks, and those done in the last 24 hours. Optionally one ward. */
	public List<Task> tasks(UUID wardId) {
		return tasks("""
				WHERE (?::uuid IS NULL OR t.ward_id = ?) AND (t.done_at IS NULL OR t.done_at >= ?)
				ORDER BY t.done_at NULLS FIRST, t.due_at NULLS LAST, t.created_at
				""", wardId, wardId, OffsetDateTime.now(clock).minusHours(24));
	}

	@Transactional
	public Task addTask(NewTask in, UUID by) {
		if (in.wardId() != null
				&& jdbc.queryForObject("SELECT count(*) FROM ward WHERE id = ?", Integer.class, in.wardId()) == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "There is no such ward.");
		}
		if (in.patientId() != null && !patients.existsById(in.patientId())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "We could not find that patient.");
		}
		UUID id = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO nurse_task (id, ward_id, patient_id, what, due_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				id, in.wardId(), in.patientId(), in.what().trim(), in.dueAt(), by, OffsetDateTime.now(clock));
		return tasks("WHERE t.id = ?", id).get(0);
	}

	@Transactional
	public Task markTask(UUID id, boolean done, UUID by) {
		int n = done
				? jdbc.update("UPDATE nurse_task SET done_by = ?, done_at = ? WHERE id = ? AND done_at IS NULL", by,
						OffsetDateTime.now(clock), id)
				: jdbc.update(
						"UPDATE nurse_task SET done_by = NULL, done_at = NULL WHERE id = ? AND done_at IS NOT NULL",
						id);
		if (n == 0 && tasks("WHERE t.id = ?", id).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that task.");
		}
		return tasks("WHERE t.id = ?", id).get(0);
	}

	// ---- The nurse's first screen
	// ---------------------------------------------------------

	public Shift shift() {
		OffsetDateTime now = OffsetDateTime.now(clock);
		OffsetDateTime dayStart = today().atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
		int[] waiting = new int[1];
		OffsetDateTime[] oldest = new OffsetDateTime[1];
		jdbc.query("SELECT count(*), min(arrived_at) FROM visit WHERE status = 'WAITING' AND arrived_at >= ?", rs -> {
			waiting[0] = rs.getInt(1);
			oldest[0] = rs.getObject(2, OffsetDateTime.class);
		}, dayStart);
		List<WithDoctor> withDoctor = jdbc.query("""
				SELECT v.id, p.first_name || ' ' || coalesce(p.last_name, ''), 'Dr ' || d.last_name, v.seen_at
				FROM visit v JOIN patients p ON p.id = v.patient_id JOIN doctor d ON d.id = v.doctor_id
				WHERE v.status = 'WITH_DOCTOR' AND v.arrived_at >= ? ORDER BY v.seen_at
				""", (rs, i) -> new WithDoctor(rs.getObject(1, UUID.class), rs.getString(2).trim(), rs.getString(3),
				rs.getObject(4, OffsetDateTime.class)), dayStart);
		List<WardLine> wards = jdbc.query("""
				SELECT w.id, w.name, count(b.id), count(b.id) FILTER (WHERE b.state = 'OCCUPIED')
				FROM ward w LEFT JOIN bed b ON b.ward_id = w.id GROUP BY w.id, w.name, w.position ORDER BY w.position
				""", (rs, i) -> new WardLine(rs.getObject(1, UUID.class), rs.getString(2), rs.getInt(3), rs.getInt(4)));
		// The next round: the earliest time today, from now on, with active orders.
		String nowHm = now.atZoneSameInstant(ClockConfig.LAGOS).toLocalTime().withSecond(0).withNano(0).toString();
		List<String> times = jdbc.queryForList("""
				SELECT t FROM ward_med_order o JOIN admission a ON a.id = o.admission_id, unnest(o.times) t
				WHERE a.status = 'ADMITTED' AND o.stopped_at IS NULL AND t >= ? ORDER BY t
				""", String.class, nowHm.substring(0, 5));
		String next = times.isEmpty() ? null : times.get(0);
		int inNext = next == null ? 0 : (int) times.stream().filter(next::equals).count();
		List<Task> open = tasks("WHERE t.done_at IS NULL ORDER BY t.due_at NULLS LAST, t.created_at");
		return new Shift(waiting[0], oldest[0] == null ? null : (int) Duration.between(oldest[0], now).toMinutes(),
				withDoctor, wards, next, inNext, open.size(), open.stream().limit(5).toList());
	}

	/** For the audit log. */
	public UUID patientOf(UUID admissionId) {
		List<UUID> p = jdbc.queryForList("SELECT patient_id FROM admission WHERE id = ?", UUID.class, admissionId);
		if (p.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that stay.");
		}
		return p.get(0);
	}

	public UUID patientOfOrder(UUID orderId) {
		List<UUID> p = jdbc.queryForList(
				"SELECT a.patient_id FROM ward_med_order o JOIN admission a ON a.id = o.admission_id WHERE o.id = ?",
				UUID.class, orderId);
		return p.isEmpty() ? null : p.get(0);
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private UUID admitted(UUID admissionId) {
		List<Object[]> a = jdbc.query("SELECT patient_id, status FROM admission WHERE id = ?",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2) }, admissionId);
		if (a.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that stay.");
		}
		if (!"ADMITTED".equals(a.get(0)[1])) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This patient is not in a bed on the ward.");
		}
		return (UUID) a.get(0)[0];
	}

	private List<Order> orders(String where, Object... args) {
		return jdbc.query(
				"""
						SELECT o.id, o.admission_id, o.medicine_id, m.name || ' ' || m.strength, o.dose, o.route, o.times, o.why,
						    o.check_first, o.ordered_by, o.ordered_at, o.stopped_by, o.stopped_at, o.prn, o.prn_every_hours,
						    o.prn_max_a_day, o.units_per_dose
						FROM ward_med_order o JOIN medicine m ON m.id = o.medicine_id
						"""
						+ where,
				(rs, i) -> new Order(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getObject(3, UUID.class), rs.getString(4), rs.getString(5), rs.getString(6),
						List.of((String[]) rs.getArray(7).getArray()), rs.getString(8), rs.getString(9),
						staffNames.of(rs.getObject(10, UUID.class)), rs.getObject(11, OffsetDateTime.class),
						staffNames.of(rs.getObject(12, UUID.class)), rs.getObject(13, OffsetDateTime.class),
						rs.getBoolean(14), rs.getObject(15, Integer.class), rs.getObject(16, Integer.class),
						rs.getInt(17)),
				args);
	}

	/** order id → time → [status, reason, by, at] for one day. */
	private Map<UUID, Map<String, Object[]>> recorded(List<UUID> orderIds, LocalDate day) {
		Map<UUID, Map<String, Object[]>> out = new LinkedHashMap<>();
		if (orderIds.isEmpty()) {
			return out;
		}
		jdbc.query("""
				SELECT order_id, due_at, status, reason, done_by, done_at FROM ward_dose
				WHERE order_id = ANY(?) AND due_at >= ? AND due_at < ?
				""", rs -> {
			String t = rs.getObject(2, OffsetDateTime.class)
				.atZoneSameInstant(ClockConfig.LAGOS)
				.toLocalTime()
				.toString();
			out.computeIfAbsent(rs.getObject(1, UUID.class), k -> new LinkedHashMap<>())
				.put(t.substring(0, 5), new Object[] { rs.getString(3), rs.getString(4), rs.getObject(5, UUID.class),
						rs.getObject(6, OffsetDateTime.class) });
		}, orderIds.toArray(UUID[]::new), day.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime(),
				day.plusDays(1).atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime());
		return out;
	}

	private List<Task> tasks(String where, Object... args) {
		return jdbc.query(
				"""
						SELECT t.id, t.ward_id, t.patient_id, p.first_name || ' ' || coalesce(p.last_name, ''), t.what, t.due_at,
						    t.created_by, t.created_at, t.done_by, t.done_at
						FROM nurse_task t LEFT JOIN patients p ON p.id = t.patient_id
						"""
						+ where,
				(rs, i) -> new Task(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getObject(3, UUID.class), rs.getString(4) == null ? null : rs.getString(4).trim(),
						rs.getString(5), rs.getObject(6, OffsetDateTime.class),
						staffNames.of(rs.getObject(7, UUID.class)), rs.getObject(8, OffsetDateTime.class),
						staffNames.of(rs.getObject(9, UUID.class)), rs.getObject(10, OffsetDateTime.class)),
				args);
	}

	private Obs obs(VitalSigns v, Integer age) {
		return new Obs(v.getId(), v.getRecordedAt(), v.getSystolic(), v.getDiastolic(), v.getPulse(),
				v.getTemperature(), v.getSpo2(), v.getRespRate(), v.getOnOxygen(),
				v.getConsciousness() == null ? null : v.getConsciousness().name(), v.getWeightKg(), v.getNote(),
				staffNames.of(v.getRecordedBy()), News2.score(v, age));
	}

	private Integer age(UUID patientId) {
		return patients.findById(patientId).map(Patient::getAge).orElse(null);
	}

	private static OffsetDateTime dueAt(LocalDate day, String time) {
		return day.atTime(LocalTime.parse(time)).atZone(ClockConfig.LAGOS).toOffsetDateTime();
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

	private static String blank(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
