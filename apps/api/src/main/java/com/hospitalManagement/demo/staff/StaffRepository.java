package com.hospitalManagement.demo.staff;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffRepository extends JpaRepository<Staff, UUID> {

	/** Only active staff can sign in. */
	Optional<Staff> findByEmailHashAndActiveTrue(String emailHash);

	boolean existsByEmailHash(String emailHash);

}
