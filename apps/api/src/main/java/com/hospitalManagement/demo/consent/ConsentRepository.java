package com.hospitalManagement.demo.consent;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentRepository extends JpaRepository<PatientConsent, UUID> {

	List<PatientConsent> findByPatientIdOrderByRecordedAtDesc(UUID patientId);

}
