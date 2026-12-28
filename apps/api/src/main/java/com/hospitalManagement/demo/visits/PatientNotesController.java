package com.hospitalManagement.demo.visits;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;

/**
 * Under /api/patients so the patient's own app can read what their doctor wrote for them.
 */
@RestController
public class PatientNotesController {

	private final VisitNoteService notes;

	private final CurrentUserService currentUser;

	public PatientNotesController(VisitNoteService notes, CurrentUserService currentUser) {
		this.notes = notes;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/patients/{patientId}/visit-notes")
	public List<VisitNoteService.ForPatient> forPatient(@PathVariable UUID patientId) {
		currentUser.requireAccessToPatient(patientId);
		AuditFilter.markPatient(patientId);
		return notes.forPatient(patientId);
	}

}
