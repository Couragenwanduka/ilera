package com.hospitalManagement.demo.pharmacy;

import java.util.List;
import java.util.UUID;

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

/**
 * Doctors prescribe and may cancel until the pharmacy starts. Pharmacists prepare, check,
 * hand over and count stock. SecurityConfig keeps patients out.
 */
@RestController
@RequestMapping("/api")
public class PharmacyController {

	private final PharmacyService service;

	private final CurrentUserService currentUser;

	public PharmacyController(PharmacyService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/medicines")
	public List<PharmacyViews.MedicineView> medicines() {
		return service.medicines();
	}

	@PostMapping("/medicines/{id}/count")
	public PharmacyViews.MedicineView count(@PathVariable UUID id, @RequestBody @Valid PharmacyViews.Count in) {
		return service.count(id, in.inStock(), require(Role.PHARMACIST).getId());
	}

	@PostMapping("/prescriptions")
	@ResponseStatus(HttpStatus.CREATED)
	public PharmacyViews.Rx prescribe(@RequestBody @Valid PharmacyViews.NewRx in) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(in.patientId());
		return service.prescribe(doctor, in);
	}

	@GetMapping(value = "/prescriptions", params = "visitId")
	public List<PharmacyViews.Rx> forVisit(@RequestParam UUID visitId) {
		require(Role.DOCTOR, Role.NURSE, Role.PHARMACIST);
		return service.forVisit(visitId);
	}

	@PostMapping("/prescriptions/{id}/cancel")
	public PharmacyViews.Rx cancel(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.cancel(id, doctor);
	}

	@GetMapping("/pharmacy/queue")
	public PharmacyViews.Queue queue() {
		require(Role.PHARMACIST);
		return service.queue();
	}

	@GetMapping("/pharmacy/find")
	public PharmacyViews.Rx find(@RequestParam String reference) {
		require(Role.PHARMACIST);
		PharmacyViews.Rx rx = service.byReference(reference);
		AuditFilter.markPatient(rx.patient().id());
		return rx;
	}

	@PostMapping("/prescriptions/{id}/start")
	public PharmacyViews.Rx start(@PathVariable UUID id) {
		UUID by = require(Role.PHARMACIST).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.start(id, by);
	}

	@PostMapping("/prescriptions/{id}/ready")
	public PharmacyViews.Rx ready(@PathVariable UUID id) {
		UUID by = require(Role.PHARMACIST).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.ready(id, by);
	}

	@PostMapping("/prescriptions/{id}/collect")
	public PharmacyViews.Rx collect(@PathVariable UUID id) {
		UUID by = require(Role.PHARMACIST).getId();
		AuditFilter.markPatient(service.patientOf(id));
		return service.collect(id, by);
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
