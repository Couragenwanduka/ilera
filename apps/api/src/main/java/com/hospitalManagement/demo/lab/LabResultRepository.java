package com.hospitalManagement.demo.lab;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LabResultRepository extends JpaRepository<LabResult, UUID> {

	Optional<LabResult> findByOrderId(UUID orderId);

	List<LabResult> findByOrderIdIn(Collection<UUID> orderIds);

}
