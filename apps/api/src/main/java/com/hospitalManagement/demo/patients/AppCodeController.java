package com.hospitalManagement.demo.patients;

import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;

/** The desk (nurse, doctor or admin, under /api/visits) gives a walk-in an app code. */
@RestController
public class AppCodeController {

	private final AppCodeService service;

	private final CurrentUserService currentUser;

	public AppCodeController(AppCodeService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/visits/patients/{id}/app-code")
	public AppCodeService.Status status(@PathVariable UUID id) {
		return service.status(id);
	}

	/** The code is in this answer only. Ask the patient for ID before giving it. */
	@PostMapping("/api/visits/patients/{id}/app-code")
	public AppCodeService.Issued issue(@PathVariable UUID id) {
		AuditFilter.markPatient(id);
		return service.issue(id, currentUser.signedIn().getId());
	}

}
