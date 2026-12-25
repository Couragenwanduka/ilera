package com.hospitalManagement.demo.wards;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface BedRepository extends JpaRepository<Bed, UUID> {

	List<Bed> findAllByOrderByPosition();

	List<Bed> findByWardIdOrderByPosition(UUID wardId);

	/** Lock the bed while it is given, so two people cannot give it at once. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	java.util.Optional<Bed> findWithLockById(UUID id);

}
