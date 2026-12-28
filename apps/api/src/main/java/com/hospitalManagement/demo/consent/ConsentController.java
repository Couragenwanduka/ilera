package com.hospitalManagement.demo.consent;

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

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** A patient's consent choices. Patients change their own; admins record paper forms. */
@RestController
@RequestMapping("/api/patients/{patientId}/consents")
public class ConsentController {

	public record Change(@NotNull ConsentKind kind, @NotNull Boolean granted, @NotBlank String wording) {
	}

	private final ConsentService consentService;

	private final CurrentUserService currentUserService;

	public ConsentController(ConsentService consentService, CurrentUserService currentUserService) {
		this.consentService = consentService;
		this.currentUserService = currentUserService;
	}

	@GetMapping
	public List<ConsentService.Current> current(@PathVariable UUID patientId) {
		currentUserService.requireAccessToPatient(patientId);
		return consentService.current(patientId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ConsentService.Current change(@PathVariable UUID patientId, @RequestBody @Valid Change change) {
		// SecurityConfig lets only patients and admins reach this; this stops a patient
		// changing someone else's.
		currentUserService.requireAccessToPatient(patientId);
		SignedInUser me = currentUserService.signedIn();
		PatientConsent saved = consentService.record(patientId, change.kind(), change.granted(), change.wording(),
				me.getId());
		return new ConsentService.Current(saved.getKind(), saved.isGranted(), saved.getWording(),
				saved.getRecordedAt());
	}

}
