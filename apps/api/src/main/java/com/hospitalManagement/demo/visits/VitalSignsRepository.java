package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface VitalSignsRepository extends JpaRepository<VitalSigns, UUID> {

	Optional<VitalSigns> findFirstByVisitIdOrderByRecordedAtDesc(UUID visitId);

	List<VitalSigns> findByVisitIdIn(Collection<UUID> visitIds);

}
