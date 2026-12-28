package com.hospitalManagement.demo.lab;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/**
 * Lab tests: doctors order and sign off, the lab reports, nurses and the lab take
 * samples. SecurityConfig keeps patients out of all of this; each action checks the role
 * it needs.
 */
@RestController
@RequestMapping("/api")
public class LabController {

	private final LabService service;

	private final CurrentUserService currentUser;

	public LabController(LabService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/lab/tests")
	public List<LabViews.Test> tests() {
		return service.tests();
	}

	@PostMapping("/orders")
	@ResponseStatus(HttpStatus.CREATED)
	public List<LabViews.Order> order(@RequestBody @Valid LabViews.NewOrder in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(in.patientId());
		return service.order(doctor, in);
	}

	/**
	 * Doctors get their own recent orders; the lab and nurses get everything still open.
	 */
	@GetMapping("/orders")
	public List<LabViews.Order> orders() {
		SignedInUser me = currentUser.signedIn();
		return me.getRole() == Role.DOCTOR ? service.recentFor(me.getId()) : service.open();
	}

	@PostMapping("/orders/{id}/cancel")
	public LabViews.Order cancel(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOfOrder(id));
		return service.cancel(id, doctor);
	}

	@PostMapping("/orders/{id}/collect")
	public LabViews.Order collect(@PathVariable UUID id) {
		UUID by = require(Role.NURSE, Role.LAB).getId();
		AuditFilter.markPatient(service.patientOfOrder(id));
		return service.collect(id, by);
	}

	@PostMapping("/orders/{id}/result")
	@ResponseStatus(HttpStatus.CREATED)
	public LabViews.Result report(@PathVariable UUID id, @RequestBody @Valid LabViews.Report in) {
		UUID by = require(Role.LAB).getId();
		AuditFilter.markPatient(service.patientOfOrder(id));
		return service.report(id, by, in);
	}

	@GetMapping("/results/to-review")
	public List<LabViews.ResultSummary> toReview() {
		return service.toReview(require(Role.DOCTOR).getId());
	}

	@GetMapping("/results/{id}")
	public LabViews.Result result(@PathVariable UUID id) {
		require(Role.DOCTOR, Role.NURSE, Role.LAB, Role.ADMIN);
		AuditFilter.markPatient(service.patientOfResult(id));
		return service.result(id);
	}

	@PostMapping("/results/{id}/sign")
	public LabViews.Result sign(@PathVariable UUID id, @RequestBody @Valid LabViews.SignOff in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOfResult(id));
		return service.sign(id, doctor, in.patientMessage());
	}

	/**
	 * Under /api/patients so the patient's own app can read it; patients get signed
	 * results only.
	 */
	@PostMapping("/results/{id}/critical-seen")
	public LabViews.Result criticalSeen(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOfResult(id));
		return service.criticalSeen(id, doctor);
	}

	@PostMapping("/results/{id}/correct")
	public LabViews.Result correct(@PathVariable UUID id, @Valid @RequestBody LabViews.Correct in) {
		UUID by = require(Role.LAB).getId();
		AuditFilter.markPatient(service.patientOfResult(id));
		return service.correct(id, by, in);
	}

	/** What the lab sent in the last three days. */
	@GetMapping("/lab/sent")
	public List<LabViews.Order> sent() {
		require(Role.LAB);
		return service.sent(3);
	}

	@GetMapping("/patients/{patientId}/results")
	public List<LabViews.PatientResult> forPatient(@PathVariable UUID patientId) {
		if (currentUser.signedIn().getRole() == Role.ADMIN) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The admin sees accounts, not results.");
		}
		currentUser.requireAccessToPatient(patientId);
		return service.forPatient(patientId, currentUser.signedIn().getRole() == Role.PATIENT);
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
