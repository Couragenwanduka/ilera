package com.hospitalManagement.demo.patients;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/**
 * Find a patient by name or hospital number. Clinical staff only (SecurityConfig). At
 * most 20 matches.
 */
@RestController
public class PatientSearchController {

	private final PatientRepository repository;

	private final PatientSummaries summaries;

	public PatientSearchController(PatientRepository repository, PatientSummaries summaries) {
		this.repository = repository;
		this.summaries = summaries;
	}

	@GetMapping("/api/patient-search")
	public List<PatientSummary> search(@RequestParam String q) {
		String term = q == null ? "" : q.trim().toLowerCase();
		if (term.length() < 2) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type at least 2 letters or numbers.");
		}
		List<Patient> found = repository.search("%" + term.replace("%", "").replace("_", "") + "%",
				PageRequest.of(0, 20));
		var byId = summaries.of(found);
		return found.stream().map(p -> byId.get(p.getId())).toList();
	}

}
