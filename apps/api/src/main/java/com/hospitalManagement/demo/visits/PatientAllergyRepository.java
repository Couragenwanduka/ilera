package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PatientAllergyRepository extends JpaRepository<PatientAllergy, UUID> {

	List<PatientAllergy> findByPatientIdOrderByRecordedAt(UUID patientId);

	List<PatientAllergy> findByPatientIdIn(Collection<UUID> patientIds);

}
