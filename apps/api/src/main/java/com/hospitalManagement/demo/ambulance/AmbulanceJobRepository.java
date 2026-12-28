package com.hospitalManagement.demo.ambulance;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface AmbulanceJobRepository extends JpaRepository<AmbulanceJob, UUID> {

	List<AmbulanceJob> findByStatusInOrderByCreatedAt(Collection<AmbulanceJob.Status> statuses);

	List<AmbulanceJob> findByStatusInAndClosedAtAfterOrderByClosedAtDesc(Collection<AmbulanceJob.Status> statuses,
			OffsetDateTime after);

	Optional<AmbulanceJob> findFirstByAmbulanceIdAndStatusIn(UUID ambulanceId,
			Collection<AmbulanceJob.Status> statuses);

	Optional<AmbulanceJob> findFirstByPatientIdAndSourceAndStatusIn(UUID patientId, AmbulanceJob.Source source,
			Collection<AmbulanceJob.Status> statuses);

	Optional<AmbulanceJob> findFirstByPatientIdAndSourceAndCreatedAtAfterOrderByCreatedAtDesc(UUID patientId,
			AmbulanceJob.Source source, OffsetDateTime after);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<AmbulanceJob> findWithLockById(UUID id);

}
