package com.hospitalManagement.demo.wards;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AdmissionRepository extends JpaRepository<Admission, UUID> {

	List<Admission> findByStatusOrderByRequestedAt(Admission.Status status);

	List<Admission> findByStatusAndWardId(Admission.Status status, UUID wardId);

	List<Admission> findByRequestedByIdAndStatusInOrderByRequestedAt(UUID doctorId,
			Collection<Admission.Status> statuses);

	Optional<Admission> findFirstByPatientIdAndStatusIn(UUID patientId, Collection<Admission.Status> statuses);

}
