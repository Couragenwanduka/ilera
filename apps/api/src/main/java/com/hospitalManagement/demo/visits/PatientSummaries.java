package com.hospitalManagement.demo.visits;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/**
 * The short patient line every clinical screen shows: name, number, age, sex and
 * allergies.
 */
@Component
public class PatientSummaries {

	private final PatientAllergyRepository allergies;

	public PatientSummaries(PatientAllergyRepository allergies) {
		this.allergies = allergies;
	}

	public PatientSummary of(Patient p) {
		return of(List.of(p)).get(p.getId());
	}

	/** One allergy query for the whole list. */
	public Map<UUID, PatientSummary> of(Collection<Patient> patients) {
		Map<UUID, List<String>> names = allergyNames(patients.stream().map(Patient::getId).collect(Collectors.toSet()));
		Map<UUID, PatientSummary> out = new HashMap<>();
		for (Patient p : patients) {
			out.put(p.getId(), summary(p, names));
		}
		return out;
	}

	public Map<UUID, List<String>> allergyNames(Set<UUID> patientIds) {
		if (patientIds.isEmpty()) {
			return Map.of();
		}
		Map<UUID, List<String>> out = new HashMap<>();
		for (PatientAllergy a : allergies.findByPatientIdIn(patientIds)) {
			out.computeIfAbsent(a.getPatientId(), k -> new ArrayList<>()).add(a.getSubstance());
		}
		return out;
	}

	static PatientSummary summary(Patient p, Map<UUID, List<String>> allergyNames) {
		String name = (p.getFirstName() + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
		return new PatientSummary(p.getId(), name, p.getHospitalNumber(), p.getAge(), p.getGender().name(),
				allergyNames.getOrDefault(p.getId(), List.of()));
	}

}
