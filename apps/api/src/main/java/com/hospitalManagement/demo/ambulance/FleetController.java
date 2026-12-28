package com.hospitalManagement.demo.ambulance;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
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

/**
 * Crew moves and the rota (admin), and planned trips (the patient or family book, the
 * desk confirms).
 */
@RestController
@RequestMapping("/api/ambulance")
public class FleetController {

	private final FleetService service;

	private final CurrentUserService currentUser;

	private final AmbulanceFees fees;

	public FleetController(FleetService service, CurrentUserService currentUser, AmbulanceFees fees) {
		this.fees = fees;
		this.service = service;
		this.currentUser = currentUser;
	}

	/** The ambulance price, or null before finance sets one. */
	@GetMapping("/price")
	public AmbulanceFees.Price price() {
		require(Role.ADMIN, Role.NURSE);
		return fees.price();
	}

	@PutMapping("/price")
	public AmbulanceFees.Price setPrice(@RequestBody @jakarta.validation.Valid AmbulanceFees.NewPrice in) {
		return fees.setPrice(in, require(Role.ADMIN).getId());
	}

	/** Where one job's fee stands. */
	@GetMapping("/jobs/{id}/fee")
	public AmbulanceFees.Fee fee(@PathVariable UUID id) {
		require(Role.ADMIN, Role.NURSE, Role.DOCTOR);
		return fees.fee(id);
	}

	@GetMapping("/crew")
	public List<FleetService.CrewMember> crew() {
		require(Role.ADMIN, Role.NURSE);
		return service.crew();
	}

	@PutMapping("/crew/{staffId}")
	public List<FleetService.CrewMember> move(@PathVariable UUID staffId, @RequestBody FleetService.MoveCrew in) {
		require(Role.ADMIN);
		return service.move(staffId, in.ambulanceId());
	}

	@GetMapping("/rota")
	public FleetService.Rota rota(@RequestParam(required = false) LocalDate from) {
		require(Role.ADMIN, Role.NURSE, Role.CREW);
		return service.rota(from, 7);
	}

	@PutMapping("/rota")
	public FleetService.Rota setShift(@Valid @RequestBody FleetService.SetShift in) {
		return service.setShift(in, require(Role.ADMIN).getId());
	}

	// ---- Planned trips ----

	@PostMapping("/trips")
	@ResponseStatus(HttpStatus.CREATED)
	public FleetService.Trip book(@Valid @RequestBody FleetService.NewTrip in) {
		SignedInUser me = require(Role.PATIENT, Role.ADMIN, Role.NURSE);
		currentUser.requireSelfOrFamily(in.patientId(), com.hospitalManagement.demo.security.FamilyScope.AMBULANCE);
		AuditFilter.markPatient(in.patientId());
		return service.book(in, me.getId());
	}

	@GetMapping("/trips")
	public List<FleetService.Trip> desk() {
		require(Role.ADMIN, Role.NURSE);
		return service.desk();
	}

	@GetMapping("/trips/for/{patientId}")
	public List<FleetService.Trip> forPatient(@PathVariable UUID patientId) {
		require(Role.PATIENT, Role.ADMIN, Role.NURSE);
		currentUser.requireSelfOrFamily(patientId, com.hospitalManagement.demo.security.FamilyScope.AMBULANCE);
		AuditFilter.markPatient(patientId);
		return service.forPatient(patientId);
	}

	@PostMapping("/trips/{id}/confirm")
	public FleetService.Trip confirm(@PathVariable UUID id, @Valid @RequestBody FleetService.Confirm in) {
		SignedInUser me = require(Role.ADMIN);
		AuditFilter.markPatient(service.patientOf(id));
		return service.confirm(id, in.ambulanceId(), me.getId());
	}

	@PostMapping("/trips/{id}/done")
	public FleetService.Trip done(@PathVariable UUID id) {
		require(Role.ADMIN, Role.NURSE, Role.CREW);
		AuditFilter.markPatient(service.patientOf(id));
		return service.done(id);
	}

	/** The patient or family cancel their own; the desk gives a reason. */
	@PostMapping("/trips/{id}/cancel")
	public FleetService.Trip cancel(@PathVariable UUID id,
			@Valid @RequestBody(required = false) FleetService.Cancel in) {
		SignedInUser me = require(Role.PATIENT, Role.ADMIN, Role.NURSE);
		UUID patient = service.patientOf(id);
		currentUser.requireSelfOrFamily(patient, com.hospitalManagement.demo.security.FamilyScope.AMBULANCE);
		String reason = in == null ? null : in.reason();
		if (me.getRole() != Role.PATIENT && (reason == null || reason.isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Say why, so the family can be told.");
		}
		AuditFilter.markPatient(patient);
		return service.cancel(id, me.getRole() == Role.PATIENT ? null : reason, me.getId());
	}

	private SignedInUser require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!List.of(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
