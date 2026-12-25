package com.hospitalManagement.demo.patients;

import java.util.Optional;
import java.util.UUID;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PatientRepository extends JpaRepository<Patient, UUID> {
    // Custom query methods can be added here if needed
    boolean existsByEmailHash(String emailHash);
    Optional<Patient> findByEmailHash(String emailhash);

    /** Name or hospital number contains the term. term is already lower case with % around it. */
    @Query("SELECT p FROM Patient p WHERE lower(concat(p.firstName, ' ', coalesce(p.lastName, ''))) LIKE :term"
            + " OR lower(p.hospitalNumber) LIKE :term ORDER BY p.firstName, p.lastName")
    List<Patient> search(@Param("term") String term, Pageable page);
}
