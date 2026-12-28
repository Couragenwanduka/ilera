package com.hospitalManagement.demo.billing;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

	/**
	 * Locked while it is settled, so a webhook and a check from the app cannot both
	 * settle it.
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Payment> findWithLockByReference(String reference);

	Optional<Payment> findByReference(String reference);

	Optional<Payment> findByReceipt(String receipt);

	List<Payment> findByPatientIdAndStatusOrderByPaidAtDesc(UUID patientId, Payment.Status status);

	List<Payment> findByStatusAndPaidAtGreaterThanEqual(Payment.Status status, OffsetDateTime from);

	long countByNeedsReviewTrue();

	List<Payment> findByNeedsReviewTrueOrderByPaidAt();

}
