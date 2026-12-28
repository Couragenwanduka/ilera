package com.hospitalManagement.demo.death;

import java.util.Arrays;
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

/** Recording a death (the doctor) and releasing the body (the desk). */
@RestController
@RequestMapping("/api/deaths")
public class DeathController {

	private final DeathService deaths;

	private final CurrentUserService currentUser;

	private final DeathCertificates certificates;

	public DeathController(DeathService deaths, CurrentUserService currentUser, DeathCertificates certificates) {
		this.certificates = certificates;
		this.deaths = deaths;
		this.currentUser = currentUser;
	}

	@GetMapping("/prepare")
	public DeathService.Prepare prepare(@RequestParam(required = false) UUID patientId,
			@RequestParam(required = false) UUID erCaseId) {
		require(Role.DOCTOR);
		AuditFilter.markPatient(patientId);
		return deaths.prepare(patientId, erCaseId);
	}

	/** Signing is final: the record can't be changed after. */
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public DeathService.DeathView sign(@RequestBody @Valid DeathService.NewDeath in) {
		UUID doctor = require(Role.DOCTOR);
		AuditFilter.markPatient(in.patientId());
		return deaths.sign(in, doctor);
	}

	@GetMapping
	public List<DeathService.Line> list() {
		require(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		return deaths.list();
	}

	@GetMapping("/patient/{patientId}")
	public DeathService.DeathView forPatient(@PathVariable UUID patientId) {
		SignedInUser me = me(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		AuditFilter.markPatient(patientId);
		return deaths.view(deaths.forPatient(patientId), clinical(me));
	}

	@GetMapping("/{id}")
	public DeathService.DeathView view(@PathVariable UUID id) {
		SignedInUser me = me(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.view(id, clinical(me));
	}

	/** The sample certificate, or nothing yet. Only doctors and nurses see the causes. */
	@GetMapping("/{id}/certificate")
	public org.springframework.http.ResponseEntity<DeathCertificates.Certificate> certificate(@PathVariable UUID id) {
		SignedInUser me = me(Role.DOCTOR, Role.NURSE, Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		DeathCertificates.Certificate c = certificates.get(id, clinical(me));
		return c == null ? org.springframework.http.ResponseEntity.noContent().build()
				: org.springframework.http.ResponseEntity.ok(c);
	}

	@PostMapping("/{id}/certificate")
	public DeathCertificates.Certificate certify(@PathVariable UUID id,
			@RequestBody @jakarta.validation.Valid DeathCertificates.NewCertificate in) {
		UUID doctor = require(Role.DOCTOR);
		AuditFilter.markPatient(deaths.patientOf(id));
		return certificates.certify(id, in, doctor);
	}

	@PostMapping("/{id}/mortuary")
	public DeathService.DeathView mortuary(@PathVariable UUID id) {
		SignedInUser me = me(Role.NURSE, Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.toMortuary(id, me.getId(), clinical(me));
	}

	@PostMapping("/{id}/police-cleared")
	public DeathService.DeathView policeCleared(@PathVariable UUID id,
			@RequestBody @Valid DeathService.PoliceCleared in) {
		SignedInUser me = me(Role.DOCTOR, Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.policeCleared(id, in.reference(), me.getId(), clinical(me));
	}

	@PostMapping("/{id}/belongings")
	public DeathService.DeathView belongings(@PathVariable UUID id, @RequestBody @Valid DeathService.NewBelongings in) {
		SignedInUser me = me(Role.NURSE, Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.addBelongings(id, in, me.getId(), clinical(me));
	}

	@PostMapping("/{id}/id-check")
	public DeathService.DeathView idCheck(@PathVariable UUID id, @RequestBody @Valid DeathService.IdCheck in) {
		UUID by = require(Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.checkId(id, in, by);
	}

	@PostMapping("/{id}/form")
	public DeathService.DeathView form(@PathVariable UUID id) {
		UUID by = require(Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.formSigned(id, by);
	}

	@PostMapping("/{id}/bill-talk")
	public DeathService.DeathView billTalk(@PathVariable UUID id, @RequestBody @Valid DeathService.BillChoice in) {
		require(Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.billTalk(id, in.when());
	}

	/** Someone called the family the morning after. Doctors, nurses or the desk. */
	@PostMapping("/{id}/family-call")
	public DeathService.DeathView familyCall(@PathVariable UUID id,
			@Valid @RequestBody(required = false) DeathService.FamilyCall in) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.DOCTOR && me.getRole() != Role.NURSE && me.getRole() != Role.ADMIN) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is for doctors, nurses and the desk.");
		}
		return deaths.familyCalled(id, in == null ? null : in.note(), me.getId(), me.getRole() != Role.ADMIN);
	}

	@PostMapping("/{id}/release")
	public DeathService.DeathView release(@PathVariable UUID id,
			@RequestBody(required = false) DeathService.ReleaseTo in) {
		UUID by = require(Role.ADMIN);
		AuditFilter.markPatient(deaths.patientOf(id));
		return deaths.release(id, in == null ? null : in.releasedTo(), by);
	}

	private static boolean clinical(SignedInUser me) {
		return me.getRole() == Role.DOCTOR || me.getRole() == Role.NURSE;
	}

	private UUID require(Role... roles) {
		return me(roles).getId();
	}

	private SignedInUser me(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
