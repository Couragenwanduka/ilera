package com.hospitalManagement.demo.wards;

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
 * Doctors ask for beds and discharge; the bed manager (admin) gives beds; nurses see
 * their ward and mark beds clean. SecurityConfig keeps everyone else out.
 */
@RestController
@RequestMapping("/api")
public class WardController {

	private final WardService service;

	private final CurrentUserService currentUser;

	public WardController(WardService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/wards")
	public List<WardViews.WardSummary> wards() {
		return service.overview();
	}

	@GetMapping("/wards/{id}")
	public WardViews.WardDetail ward(@PathVariable UUID id) {
		require(Role.NURSE, Role.DOCTOR, Role.ADMIN);
		return service.ward(id);
	}

	@PostMapping("/beds/{id}/clean")
	public WardViews.BedView clean(@PathVariable UUID id) {
		require(Role.NURSE, Role.ADMIN);
		return service.clean(id);
	}

	@PostMapping("/admissions")
	@ResponseStatus(HttpStatus.CREATED)
	public WardViews.AdmissionView request(@RequestBody @Valid WardViews.NewAdmission in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(in.patientId());
		return service.request(doctor, in);
	}

	@GetMapping("/admissions/waiting")
	public List<WardViews.AdmissionView> waiting() {
		require(Role.ADMIN, Role.NURSE);
		return service.waiting();
	}

	@GetMapping("/admissions/mine")
	public List<WardViews.AdmissionView> mine() {
		return service.mine(require(Role.DOCTOR).getId());
	}

	@GetMapping("/admissions/{id}")
	public WardViews.AdmissionView get(@PathVariable UUID id) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.get(id);
	}

	@PostMapping("/admissions/{id}/bed")
	public WardViews.AdmissionView giveBed(@PathVariable UUID id, @RequestBody @Valid WardViews.GiveBed in) {
		UUID by = require(Role.ADMIN).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.giveBed(id, in.bedId(), by);
	}

	@org.springframework.web.bind.annotation.PutMapping("/admissions/{id}/expected-home")
	public WardViews.AdmissionView expectedHome(@PathVariable UUID id, @RequestBody WardViews.ExpectedHome in) {
		require(Role.DOCTOR);
		AuditFilter.markPatient(service.patientOf(id));
		return service.setExpectedHome(id, in.date());
	}

	@PostMapping("/admissions/{id}/cancel")
	public WardViews.AdmissionView cancel(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.cancel(id, doctor);
	}

	@PostMapping("/admissions/{id}/discharge")
	public WardViews.AdmissionView discharge(@PathVariable UUID id, @RequestBody @Valid WardViews.Discharge in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.discharge(id, doctor, in.summary(), in.checklist());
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
