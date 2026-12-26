package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface VitalSignsRepository extends JpaRepository<VitalSigns, UUID> {

	Optional<VitalSigns> findFirstByVisitIdOrderByRecordedAtDesc(UUID visitId);

	/** The latest reading and the one before it. */
	List<VitalSigns> findFirst2ByVisitIdOrderByRecordedAtDesc(UUID visitId);

	List<VitalSigns> findByVisitIdIn(Collection<UUID> visitIds);

	/** The record's latest sent readings, newest first. */
	List<VitalSigns> findFirst6ByPatientIdAndSentTrueOrderByRecordedAtDesc(UUID patientId);

}
