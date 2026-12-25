package com.hospitalManagement.demo.pharmacy;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PrescriptionRepository extends JpaRepository<Prescription, UUID> {

	List<Prescription> findByStatusInOrderByPrescribedAt(Collection<Prescription.Status> statuses);

	List<Prescription> findByVisitIdOrderByPrescribedAt(UUID visitId);

	List<Prescription> findByPatientIdOrderByPrescribedAtDesc(UUID patientId);

	Optional<Prescription> findByReferenceIgnoreCase(String reference);

}
