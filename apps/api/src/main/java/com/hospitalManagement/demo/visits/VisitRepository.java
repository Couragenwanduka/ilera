package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface VisitRepository extends JpaRepository<Visit, UUID> {

	List<Visit> findByArrivedAtBetweenOrderByArrivedAt(OffsetDateTime from, OffsetDateTime to);

	List<Visit> findByArrivedAtBetweenAndStatusIn(OffsetDateTime from, OffsetDateTime to,
			Collection<Visit.Status> statuses);

	Optional<Visit> findByAppointmentId(UUID appointmentId);

	List<Visit> findByAppointmentIdIn(Collection<UUID> appointmentIds);

}
