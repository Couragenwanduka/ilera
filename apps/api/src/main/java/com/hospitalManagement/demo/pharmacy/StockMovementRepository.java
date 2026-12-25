package com.hospitalManagement.demo.pharmacy;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StockMovementRepository extends JpaRepository<StockMovement, UUID> {

	List<StockMovement> findByPrescriptionId(UUID prescriptionId);

}
