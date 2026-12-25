package com.hospitalManagement.demo.lab;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LabOrderRepository extends JpaRepository<LabOrder, UUID> {

	List<LabOrder> findByOrderedByIdAndOrderedAtAfterOrderByOrderedAtDesc(UUID doctorId, OffsetDateTime after);

	List<LabOrder> findByStatusInOrderByOrderedAt(Collection<LabOrder.Status> statuses);

	List<LabOrder> findByOrderedByIdAndStatusOrderByOrderedAt(UUID doctorId, LabOrder.Status status);

	List<LabOrder> findByPatientIdOrderByOrderedAtDesc(UUID patientId);

	List<LabOrder> findByPatientIdAndTestCodeAndStatusIn(UUID patientId, String testCode,
			Collection<LabOrder.Status> statuses);

}
