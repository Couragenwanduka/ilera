package com.hospitalManagement.demo.theatre;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SurgeryRepository extends JpaRepository<Surgery, UUID> {

	/** Every surgery that is not cancelled and overlaps [from, to). */
	@Query("SELECT s FROM Surgery s WHERE s.status <> com.hospitalManagement.demo.theatre.Surgery.Status.CANCELLED"
			+ " AND s.startsAt < :to AND s.endsAt > :from ORDER BY s.startsAt")
	List<Surgery> overlapping(@Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to);

	List<Surgery> findByStartsAtBetweenOrderByStartsAt(OffsetDateTime from, OffsetDateTime to);

}
