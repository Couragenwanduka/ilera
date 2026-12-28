package com.hospitalManagement.demo.consent;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.patients.PatientNotFoundException;
import com.hospitalManagement.demo.patients.PatientRepository;

@Service
public class ConsentService {

	/**
	 * The current answer for one kind. recordedAt is null when the patient has never
	 * answered.
	 */
	public record Current(ConsentKind kind, boolean granted, String wording, java.time.OffsetDateTime recordedAt) {
	}

	private final ConsentRepository repository;

	private final PatientRepository patientRepository;

	public ConsentService(ConsentRepository repository, PatientRepository patientRepository) {
		this.repository = repository;
		this.patientRepository = patientRepository;
	}

	/** One entry per kind. No answer yet counts as no. */
	public List<Current> current(UUID patientId) {
		requirePatient(patientId);
		Map<ConsentKind, PatientConsent> latest = new EnumMap<>(ConsentKind.class);
		for (PatientConsent c : repository.findByPatientIdOrderByRecordedAtDesc(patientId)) {
			latest.putIfAbsent(c.getKind(), c);
		}
		List<Current> out = new ArrayList<>();
		for (ConsentKind kind : ConsentKind.values()) {
			PatientConsent c = latest.get(kind);
			out.add(c == null ? new Current(kind, false, null, null)
					: new Current(kind, c.isGranted(), c.getWording(), c.getRecordedAt()));
		}
		return out;
	}

	/**
	 * Whether the patient currently agrees. The ML export must call this before using a
	 * record.
	 */
	public boolean isGranted(UUID patientId, ConsentKind kind) {
		return current(patientId).stream().anyMatch(c -> c.kind() == kind && c.granted());
	}

	public PatientConsent record(UUID patientId, ConsentKind kind, boolean granted, String wording, UUID recordedBy) {
		requirePatient(patientId);
		if (wording == null || wording.isBlank() || wording.length() > 20) {
			throw new IllegalArgumentException("wording must name the consent text version, up to 20 characters");
		}
		PatientConsent c = new PatientConsent();
		c.setPatientId(patientId);
		c.setKind(kind);
		c.setGranted(granted);
		c.setWording(wording);
		c.setRecordedBy(recordedBy);
		return repository.save(c);
	}

	private void requirePatient(UUID patientId) {
		if (!patientRepository.existsById(patientId)) {
			throw new PatientNotFoundException(patientId);
		}
	}

}
