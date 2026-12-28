package com.hospitalManagement.demo.billing;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Money for some charges. Desk payments succeed at once; Paystack ones wait for Paystack
 * to confirm.
 */
@Entity
@Table(name = "payment")
@Getter
@Setter
@NoArgsConstructor
public class Payment {

	public enum Method {

		/**
		 * DEPOSIT: paid from money the patient left with us earlier; no new money came
		 * in.
		 */
		CASH, CARD_AT_DESK, TRANSFER_AT_DESK, PAYSTACK, DEPOSIT

	}

	public enum Status {

		PENDING, SUCCESS, FAILED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false, length = 40)
	private String reference;

	private String receipt;

	@Column(nullable = false, updatable = false)
	private UUID patientId;

	@Column(nullable = false, updatable = false)
	private long amountKobo;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 16)
	private Method method;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Status status;

	private String channel;

	private UUID takenBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime createdAt;

	private OffsetDateTime paidAt;

	@Column(nullable = false)
	private boolean needsReview;

}
