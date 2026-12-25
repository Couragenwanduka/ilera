package com.hospitalManagement.demo.billing;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ChargeRepository extends JpaRepository<Charge, UUID> {

	List<Charge> findByPatientIdAndStatusOrderByCreatedAt(UUID patientId, Charge.Status status);

	List<Charge> findBySourceTypeAndSourceIdAndStatusNot(String sourceType, UUID sourceId, Charge.Status status);

	List<Charge> findByPaymentId(UUID paymentId);

	List<Charge> findByIdIn(Collection<UUID> ids);

	List<Charge> findByStatus(Charge.Status status);

}
