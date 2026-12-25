package com.hospitalManagement.demo.ambulance;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface AmbulanceRepository extends JpaRepository<Ambulance, UUID> {

	List<Ambulance> findAllByOrderByPosition();

	/** Locked while a van is sent, so two nurses cannot send the same van. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Ambulance> findWithLockById(UUID id);

}
