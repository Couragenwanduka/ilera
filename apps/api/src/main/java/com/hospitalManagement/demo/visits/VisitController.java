package com.hospitalManagement.demo.visits;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;
import com.hospitalManagement.demo.visits.VisitViews.DeskRow;
import com.hospitalManagement.demo.visits.VisitViews.DoctorDay;
import com.hospitalManagement.demo.visits.VisitViews.QueueItem;
import com.hospitalManagement.demo.visits.VisitViews.VisitDetail;

import jakarta.validation.Valid;

/**
 * The clinic floor. SecurityConfig lets nurses, doctors and admins in; some actions are
 * narrower.
 */
@RestController
@RequestMapping("/api/visits")
public class VisitController {

	private final VisitService service;

	private final CurrentUserService currentUser;

	private final VisitNoteService notes;

	public VisitController(VisitService service, CurrentUserService currentUser, VisitNoteService notes) {
		this.service = service;
		this.currentUser = currentUser;
		this.notes = notes;
	}

	@GetMapping("/front-desk")
	public List<DeskRow> frontDesk() {
		return service.frontDesk();
	}

	@PostMapping("/check-in")
	public DeskRow checkIn(@RequestBody @Valid VisitViews.CheckIn in) {
		DeskRow row = service.checkIn(in.appointmentId(), currentUser.signedIn().getId());
		AuditFilter.markPatient(row.patient().id());
		return row;
	}

	/** The front desk marks a booking the patient did not come to. */
	@PostMapping("/appointments/{appointmentId}/missed")
	public DeskRow missed(@PathVariable UUID appointmentId) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.NURSE && me.getRole() != Role.ADMIN) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The front desk marks missed bookings.");
		}
		DeskRow row = service.markMissed(appointmentId, me.getId());
		AuditFilter.markPatient(row.patient().id());
		return row;
	}

	@PostMapping("/walk-in")
	@ResponseStatus(HttpStatus.CREATED)
	public DeskRow walkIn(@RequestBody @Valid VisitViews.WalkIn in) {
		DeskRow row = service.walkIn(in, currentUser.signedIn().getId());
		AuditFilter.markPatient(row.patient().id());
		return row;
	}

	@GetMapping("/queue")
	public List<QueueItem> queue() {
		return service.queue();
	}

	@GetMapping("/{id}")
	public VisitDetail detail(@PathVariable UUID id) {
		VisitDetail d = service.detail(id);
		AuditFilter.markPatient(d.patient().id());
		return d;
	}

	@PostMapping("/{id}/vitals")
	public VisitDetail vitals(@PathVariable UUID id, @RequestBody @Valid VisitViews.NewReading reading) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.NURSE && me.getRole() != Role.DOCTOR) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only nurses and doctors record vitals.");
		}
		AuditFilter.markPatient(service.patientOf(id));
		return service.recordVitals(id, reading, me.getId());
	}

	@GetMapping("/doctor/today")
	public DoctorDay doctorToday() {
		return service.doctorDay(doctorId());
	}

	@PostMapping("/{id}/start")
	public VisitDetail start(@PathVariable UUID id) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.start(id, doctorId());
	}

	@PostMapping("/{id}/finish")
	public VisitDetail finish(@PathVariable UUID id) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.finish(id, doctorId());
	}

	/**
	 * The visit note, or no content when none is written yet. Doctors and nurses read it.
	 */
	@GetMapping("/{id}/note")
	public org.springframework.http.ResponseEntity<VisitNoteService.Note> note(@PathVariable UUID id) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.NURSE && me.getRole() != Role.DOCTOR) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The care team reads visit notes.");
		}
		AuditFilter.markPatient(service.patientOf(id));
		VisitNoteService.Note n = notes.get(id);
		return n == null ? org.springframework.http.ResponseEntity.noContent().build()
				: org.springframework.http.ResponseEntity.ok(n);
	}

	/**
	 * Saves the draft. The same call is used for every save; finishing the visit locks
	 * it.
	 */
	@PutMapping("/{id}/note")
	public VisitNoteService.Note saveNote(@PathVariable UUID id, @RequestBody @Valid VisitNoteService.Draft draft) {
		AuditFilter.markPatient(service.patientOf(id));
		return notes.save(id, draft, doctorId());
	}

	private UUID doctorId() {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.DOCTOR) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only doctors can do this.");
		}
		return me.getId();
	}

}
