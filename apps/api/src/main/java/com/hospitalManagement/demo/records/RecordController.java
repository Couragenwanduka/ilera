package com.hospitalManagement.demo.records;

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
 * The patient record. Doctors and nurses only (SecurityConfig); every open is in the
 * audit log.
 */
@RestController
@RequestMapping("/api/records")
public class RecordController {

	private final RecordService service;

	private final CurrentUserService currentUser;

	public RecordController(RecordService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/mine")
	public List<RecordViews.MyPatient> mine(@RequestParam(required = false) String q) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.DOCTOR) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is the doctor's own list.");
		}
		return service.mine(me.getId(), q);
	}

	@GetMapping("/{patientId}")
	public RecordViews.Record record(@PathVariable UUID patientId) {
		AuditFilter.markPatient(patientId);
		return service.record(patientId);
	}

	@PostMapping("/{patientId}/allergies")
	@ResponseStatus(HttpStatus.CREATED)
	public RecordViews.Allergy addAllergy(@PathVariable UUID patientId, @RequestBody @Valid RecordViews.NewAllergy in) {
		AuditFilter.markPatient(patientId);
		return service.addAllergy(patientId, in, currentUser.signedIn().getId());
	}

}
