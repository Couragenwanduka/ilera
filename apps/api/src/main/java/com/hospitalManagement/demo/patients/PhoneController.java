package com.hospitalManagement.demo.patients;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;

/**
 * The full phone number, for one call from the record. Screens show only the last digits;
 * staff (nurse, doctor or admin, under /api/visits) press Call to get the number, and
 * each time is in the audit log under the patient.
 */
@RestController
public class PhoneController {

	public enum Who {

		PATIENT, KIN

	}

	public record Phone(String name, String relationship, String phone) {
	}

	private final PatientRepository patients;

	private final PatientService patientService;

	public PhoneController(PatientRepository patients, PatientService patientService) {
		this.patients = patients;
		this.patientService = patientService;
	}

	@GetMapping("/api/visits/patients/{id}/phone")
	public Phone phone(@PathVariable UUID id, @RequestParam(defaultValue = "PATIENT") Who who) {
		AuditFilter.markPatient(id);
		Patient p = patientService.decrypted(patients.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find this patient.")));
		String phone = who == Who.KIN ? p.getEmergencyContactPhone() : p.getPhoneNumber();
		if (phone == null || phone.isBlank()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No phone number is on file.");
		}
		return who == Who.KIN
				? new Phone(p.getEmergencyContactName(), p.getEmergencyContactRelationship(), phone.trim())
				: new Phone(p.getFirstName() + " " + p.getLastName(), null, phone.trim());
	}

}
