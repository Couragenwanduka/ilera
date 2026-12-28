package com.hospitalManagement.demo.theatre;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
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

/** Theatre times, booking, the safety checks, and the day's list. */
@Service
public class TheatreService {

	static final LocalTime OPENS = LocalTime.of(8, 0);

	static final LocalTime CLOSES = LocalTime.of(18, 0);

	private static final int STEP_MINUTES = 30;

	private static final int MAX_SLOTS = 8;

	/**
	 * Outside "today", offer a couple of times a day so the choice spans several days.
	 */
	private static final int PER_DAY = 2;

	private final SurgeryRepository surgeries;

	private final TheatreRepository theatres;

	private final PatientRepository patients;

	private final DoctorRepository doctors;

	private final PatientSummaries summaries;

	private final StaffNames staffNames;

	private final JdbcTemplate jdbc;

	private final BillingService billing;

	private final Clock clock;

	public TheatreService(SurgeryRepository surgeries, TheatreRepository theatres, PatientRepository patients,
			DoctorRepository doctors, PatientSummaries summaries, StaffNames staffNames, JdbcTemplate jdbc,
			BillingService billing, Clock clock) {
		this.surgeries = surgeries;
		this.theatres = theatres;
		this.patients = patients;
		this.doctors = doctors;
		this.summaries = summaries;
		this.staffNames = staffNames;
		this.jdbc = jdbc;
		this.billing = billing;
		this.clock = clock;
	}

	// ---- Times
	// ------------------------------------------------------------------------------

	/**
	 * The first free times that fit, on a 30-minute grid between 08:00 and 18:00 Lagos
	 * time. Today gets every free time; the other ranges get two a day.
	 */
	@Transactional(readOnly = true)
	public List<TheatreViews.Slot> slots(int minutes, Surgery.Urgency urgency) {
		if (minutes < 15 || minutes > 480) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A surgery takes 15 minutes to 8 hours.");
		}
		LocalDate today = LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		int fromDay = urgency == Surgery.Urgency.PLANNED ? 7 : 0;
		int toDay = switch (urgency) {
			case TODAY -> 0;
			case WEEK -> 6;
			case PLANNED -> 35;
		};
		ZonedDateTime now = ZonedDateTime.now(clock.withZone(ClockConfig.LAGOS));
		List<Theatre> rooms = theatres.findAllByOrderByPosition();
		OffsetDateTime windowFrom = today.plusDays(fromDay).atTime(OPENS).atZone(ClockConfig.LAGOS).toOffsetDateTime();
		OffsetDateTime windowTo = today.plusDays(toDay).atTime(CLOSES).atZone(ClockConfig.LAGOS).toOffsetDateTime();
		Map<UUID, List<Surgery>> taken = surgeries.overlapping(windowFrom, windowTo)
			.stream()
			.collect(Collectors.groupingBy(Surgery::getTheatreId));
		List<Closure> shut = closures(windowFrom, windowTo);
		List<TheatreViews.Slot> out = new ArrayList<>();
		for (int d = fromDay; d <= toDay && out.size() < MAX_SLOTS; d++) {
			LocalDate day = today.plusDays(d);
			int dayCap = urgency == Surgery.Urgency.TODAY ? MAX_SLOTS : PER_DAY;
			int thisDay = 0;
			for (LocalTime t = OPENS; !t.plusMinutes(minutes).isAfter(CLOSES) && out.size() < MAX_SLOTS
					&& thisDay < dayCap; t = t.plusMinutes(STEP_MINUTES)) {
				ZonedDateTime start = day.atTime(t).atZone(ClockConfig.LAGOS);
				if (start.isBefore(now)) {
					continue;
				}
				OffsetDateTime s = start.toOffsetDateTime();
				OffsetDateTime e = s.plusMinutes(minutes);
				for (Theatre room : rooms) {
					boolean free = taken.getOrDefault(room.getId(), List.of())
						.stream()
						.noneMatch(x -> x.getStartsAt().isBefore(e) && x.getEndsAt().isAfter(s))
							&& shut.stream().noneMatch(c -> c.covers(room.getId(), s, e));
					if (free) {
						out.add(new TheatreViews.Slot(room.getId(), room.getName(), s));
						thisDay++;
						break;
					}
				}
			}
		}
		return out;
	}

	// ---- Closures
	// ---------------------------------------------------------------------------

	/** A closure; theatreId null closes every theatre. */
	record Closure(UUID theatreId, OffsetDateTime from, OffsetDateTime to, String reason) {
		boolean covers(UUID room, OffsetDateTime s, OffsetDateTime e) {
			return (theatreId == null || theatreId.equals(room)) && from.isBefore(e) && to.isAfter(s);
		}
	}

	private List<Closure> closures(OffsetDateTime from, OffsetDateTime to) {
		return jdbc.query(
				"SELECT theatre_id, from_at, to_at, reason FROM theatre_closure WHERE from_at < ? AND to_at > ?",
				(rs, i) -> new Closure(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class),
						rs.getObject(3, OffsetDateTime.class), rs.getString(4)),
				to, from);
	}

	@Transactional(readOnly = true)
	public List<TheatreViews.ClosureView> upcomingClosures() {
		return jdbc.query("""
				SELECT c.id, c.theatre_id, t.name, c.from_at, c.to_at, c.reason, c.set_by, c.set_at
				FROM theatre_closure c LEFT JOIN theatre t ON t.id = c.theatre_id
				WHERE c.to_at > ? ORDER BY c.from_at
				""",
				(rs, i) -> new TheatreViews.ClosureView(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getString(3) == null ? "Every theatre" : rs.getString(3),
						rs.getObject(4, OffsetDateTime.class), rs.getObject(5, OffsetDateTime.class), rs.getString(6),
						staffNames.of(rs.getObject(7, UUID.class)), rs.getObject(8, OffsetDateTime.class)),
				OffsetDateTime.now(clock));
	}

	/**
	 * Closes a theatre (or all). Refused while surgeries are booked inside it: move them
	 * first.
	 */
	@Transactional
	public List<TheatreViews.ClosureView> close(TheatreViews.NewClosure in, UUID by) {
		if (!in.to().isAfter(in.from())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The end comes after the start.");
		}
		if (in.to().isBefore(OffsetDateTime.now(clock))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That time has passed.");
		}
		if (in.theatreId() != null && !theatres.existsById(in.theatreId())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that theatre.");
		}
		List<String> booked = surgeries.overlapping(in.from(), in.to())
			.stream()
			.filter(x -> in.theatreId() == null || x.getTheatreId().equals(in.theatreId()))
			.map(x -> x.getProcedure() + " at "
					+ x.getStartsAt()
						.atZoneSameInstant(ClockConfig.LAGOS)
						.toLocalDateTime()
						.toString()
						.replace('T', ' '))
			.toList();
		if (!booked.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Surgeries are booked then: " + String.join("; ", booked) + ". Move them first.");
		}
		jdbc.update("""
				INSERT INTO theatre_closure (id, theatre_id, from_at, to_at, reason, set_by, set_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				""", UUID.randomUUID(), in.theatreId(), in.from(), in.to(), in.reason().trim(), by,
				OffsetDateTime.now(clock));
		return upcomingClosures();
	}

	@Transactional
	public List<TheatreViews.ClosureView> reopen(UUID id) {
		if (jdbc.update("DELETE FROM theatre_closure WHERE id = ?", id) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that closure.");
		}
		return upcomingClosures();
	}

	// ---- Booking
	// ----------------------------------------------------------------------------

	@Transactional
	public TheatreViews.SurgeryView book(UUID surgeonId, TheatreViews.NewSurgery in) {
		Patient p = patients.findById(in.patientId())
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		Theatre room = theatres.findById(in.theatreId())
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that theatre."));
		OffsetDateTime start = in.startsAt();
		OffsetDateTime end = start.plusMinutes(in.minutes());
		LocalTime from = start.atZoneSameInstant(ClockConfig.LAGOS).toLocalTime();
		LocalTime to = end.atZoneSameInstant(ClockConfig.LAGOS).toLocalTime();
		boolean sameDay = start.atZoneSameInstant(ClockConfig.LAGOS)
			.toLocalDate()
			.equals(end.atZoneSameInstant(ClockConfig.LAGOS).toLocalDate());
		if (start.isBefore(OffsetDateTime.now(clock).minusMinutes(5))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That time has passed. Choose another.");
		}
		if (!sameDay || from.isBefore(OPENS) || to.isAfter(CLOSES)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Theatres run 08:00 to 18:00. Choose a time inside that.");
		}
		closures(start, end).stream().filter(c -> c.covers(room.getId(), start, end)).findFirst().ifPresent(c -> {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					room.getName() + " is closed then: " + c.reason() + ". Choose another time.");
		});
		boolean clash = surgeries.overlapping(start, end).stream().anyMatch(s -> s.getTheatreId().equals(room.getId()));
		if (clash) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					room.getName() + " was just booked at that time. Choose another.");
		}
		Surgery s = new Surgery();
		s.setPatient(p);
		s.setProcedure(in.procedure().trim());
		s.setUrgency(in.urgency());
		s.setTheatreId(room.getId());
		s.setStartsAt(start);
		s.setEndsAt(end);
		s.setSurgeon(doctors.getReferenceById(surgeonId));
		s.setStatus(Surgery.Status.BOOKED);
		s.setBookedAt(OffsetDateTime.now(clock));
		try {
			surgeries.saveAndFlush(s);
		}
		catch (DataIntegrityViolationException e) {
			// Someone booked the same time a moment ago; the database refused the
			// overlap.
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					room.getName() + " was just booked at that time. Choose another.");
		}
		// Theatre time is charged by the started hour.
		int hours = (in.minutes() + 59) / 60;
		billing.charge(p.getId(), Charge.Kind.THEATRE_HOUR, "STANDARD",
				s.getProcedure() + ", theatre time (" + hours + (hours == 1 ? " hour)" : " hours)"), hours, "SURGERY",
				s.getId());
		return views(List.of(s)).get(0);
	}

	@Transactional(readOnly = true)
	public TheatreViews.Day day(LocalDate date) {
		LocalDate d = date == null ? LocalDate.now(clock.withZone(ClockConfig.LAGOS)) : date;
		OffsetDateTime from = d.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime();
		List<Surgery> list = surgeries.findByStartsAtBetweenOrderByStartsAt(from, from.plusDays(1).minusNanos(1))
			.stream()
			.filter(s -> s.getStatus() != Surgery.Status.CANCELLED)
			.toList();
		List<TheatreViews.TheatreRow> rows = theatres.findAllByOrderByPosition()
			.stream()
			.map(t -> new TheatreViews.TheatreRow(t.getId(), t.getName()))
			.toList();
		return new TheatreViews.Day(d, rows, views(list));
	}

	// ---- The day of surgery
	// -----------------------------------------------------------------

	/** One surgery with its checks, for the nurse getting the patient ready. */
	@Transactional(readOnly = true)
	public TheatreViews.SurgeryView one(UUID id) {
		Surgery s = surgeries.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that surgery."));
		return views(List.of(s)).get(0);
	}

	@Transactional
	public TheatreViews.SurgeryView tick(UUID id, Surgery.Check check, boolean done, UUID by) {
		Surgery s = find(id);
		if (s.getStatus() != Surgery.Status.BOOKED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Checks can only change before the surgery starts.");
		}
		if (done) {
			jdbc.update(
					"INSERT INTO surgery_check (surgery_id, check_key, done_by, done_at) VALUES (?, ?, ?, ?)"
							+ " ON CONFLICT (surgery_id, check_key) DO NOTHING",
					id, check.name(), by, OffsetDateTime.now(clock));
		}
		else {
			jdbc.update("DELETE FROM surgery_check WHERE surgery_id = ? AND check_key = ?", id, check.name());
		}
		return views(List.of(s)).get(0);
	}

	/**
	 * Every check must be ticked first. Emergencies skip the money, never the safety
	 * checks.
	 */
	@Transactional
	public TheatreViews.SurgeryView start(UUID id) {
		Surgery s = find(id);
		if (s.getStatus() != Surgery.Status.BOOKED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This surgery has already started or is closed.");
		}
		long missing = views(List.of(s)).get(0).checks().stream().filter(c -> !c.done()).count();
		if (missing > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					missing + (missing == 1 ? " check is" : " checks are") + " not ticked. Every check comes first.");
		}
		s.setStatus(Surgery.Status.IN_THEATRE);
		s.setStartedAt(OffsetDateTime.now(clock));
		return views(List.of(s)).get(0);
	}

	@Transactional
	public TheatreViews.SurgeryView finish(UUID id) {
		Surgery s = find(id);
		if (s.getStatus() != Surgery.Status.IN_THEATRE) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This surgery is not running.");
		}
		s.setStatus(Surgery.Status.DONE);
		s.setFinishedAt(OffsetDateTime.now(clock));
		return views(List.of(s)).get(0);
	}

	@Transactional
	public TheatreViews.SurgeryView cancel(UUID id, UUID doctorId) {
		Surgery s = find(id);
		if (!s.getSurgeon().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the surgeon can cancel this surgery.");
		}
		if (s.getStatus() != Surgery.Status.BOOKED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This surgery has already started or is closed.");
		}
		s.setStatus(Surgery.Status.CANCELLED);
		s.setCancelledAt(OffsetDateTime.now(clock));
		billing.voidFor("SURGERY", s.getId());
		return views(List.of(s)).get(0);
	}

	@Transactional(readOnly = true)
	public UUID patientOf(UUID id) {
		return find(id).getPatient().getId();
	}

	// ---- Helpers
	// ----------------------------------------------------------------------------

	private record Done(UUID by, OffsetDateTime at) {
	}

	private List<TheatreViews.SurgeryView> views(List<Surgery> list) {
		if (list.isEmpty()) {
			return List.of();
		}
		Map<UUID, String> rooms = theatres.findAll()
			.stream()
			.collect(Collectors.toMap(Theatre::getId, Theatre::getName));
		Map<UUID, PatientSummary> people = summaries.of(list.stream().map(Surgery::getPatient).distinct().toList());
		Map<UUID, Map<String, Done>> ticks = ticks(list.stream().map(Surgery::getId).toList());
		return list.stream().map(s -> {
			Map<String, Done> mine = ticks.getOrDefault(s.getId(), Map.of());
			List<TheatreViews.CheckView> checks = Arrays.stream(Surgery.Check.values()).map(c -> {
				Done d = mine.get(c.name());
				return new TheatreViews.CheckView(c.name(), d != null, d == null ? null : staffNames.of(d.by()),
						d == null ? null : d.at());
			}).toList();
			return new TheatreViews.SurgeryView(s.getId(), people.get(s.getPatient().getId()), s.getProcedure(),
					s.getUrgency().name(), s.getTheatreId(), rooms.get(s.getTheatreId()), s.getStartsAt(),
					s.getEndsAt(), StaffNames.doctor(s.getSurgeon()), s.getStatus().name(), checks, s.getStartedAt(),
					s.getFinishedAt());
		}).toList();
	}

	private Map<UUID, Map<String, Done>> ticks(Collection<UUID> ids) {
		Map<UUID, Map<String, Done>> out = new HashMap<>();
		String in = ids.stream().map(x -> "?").collect(Collectors.joining(","));
		jdbc.query("SELECT surgery_id, check_key, done_by, done_at FROM surgery_check WHERE surgery_id IN (" + in + ")",
				rs -> {
					out.computeIfAbsent(rs.getObject(1, UUID.class), k -> new HashMap<>())
						.put(rs.getString(2),
								new Done(rs.getObject(3, UUID.class), rs.getObject(4, OffsetDateTime.class)));
				}, ids.toArray());
		return out;
	}

	private Surgery find(UUID id) {
		return surgeries.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that surgery."));
	}

}
