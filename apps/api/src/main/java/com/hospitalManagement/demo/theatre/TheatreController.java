package com.hospitalManagement.demo.theatre;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/** Doctors book and cancel; doctors and nurses tick checks, start and finish. */
@RestController
@RequestMapping("/api")
public class TheatreController {

	private final TheatreService service;

	private final CurrentUserService currentUser;

	public TheatreController(TheatreService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/theatres/day")
	public TheatreViews.Day day(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
		require(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		return service.day(date);
	}

	@GetMapping("/theatres/closures")
	public List<TheatreViews.ClosureView> closures() {
		require(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		return service.upcomingClosures();
	}

	@PostMapping("/theatres/closures")
	public List<TheatreViews.ClosureView> close(@jakarta.validation.Valid @RequestBody TheatreViews.NewClosure in) {
		return service.close(in, require(Role.ADMIN).getId());
	}

	@PostMapping("/theatres/closures/{id}/reopen")
	public List<TheatreViews.ClosureView> reopen(@PathVariable UUID id) {
		require(Role.ADMIN);
		return service.reopen(id);
	}

	@GetMapping("/theatres/slots")
	public List<TheatreViews.Slot> slots(@RequestParam int minutes, @RequestParam Surgery.Urgency urgency) {
		require(Role.DOCTOR);
		return service.slots(minutes, urgency);
	}

	@PostMapping("/surgeries")
	@ResponseStatus(HttpStatus.CREATED)
	public TheatreViews.SurgeryView book(@RequestBody @Valid TheatreViews.NewSurgery in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(in.patientId());
		return service.book(doctor, in);
	}

	@GetMapping("/surgeries/{id}")
	public TheatreViews.SurgeryView one(@PathVariable UUID id) {
		require(Role.DOCTOR, Role.NURSE);
		AuditFilter.markPatient(service.patientOf(id));
		return service.one(id);
	}

	@PostMapping("/surgeries/{id}/checks/{check}")
	public TheatreViews.SurgeryView tick(@PathVariable UUID id, @PathVariable Surgery.Check check,
			@RequestBody TheatreViews.Tick in) {
		UUID by = require(Role.DOCTOR, Role.NURSE).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.tick(id, check, in.done(), by);
	}

	@PostMapping("/surgeries/{id}/start")
	public TheatreViews.SurgeryView start(@PathVariable UUID id) {
		require(Role.DOCTOR, Role.NURSE);
		AuditFilter.markPatient(service.patientOf(id));
		return service.start(id);
	}

	@PostMapping("/surgeries/{id}/finish")
	public TheatreViews.SurgeryView finish(@PathVariable UUID id) {
		require(Role.DOCTOR, Role.NURSE);
		AuditFilter.markPatient(service.patientOf(id));
		return service.finish(id);
	}

	@PostMapping("/surgeries/{id}/cancel")
	public TheatreViews.SurgeryView cancel(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.cancel(id, doctor);
	}

	private SignedInUser require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		for (Role r : roles) {
			if (me.getRole() == r) {
				return me;
			}
		}
		throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
	}

}
