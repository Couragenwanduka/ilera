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
 * One line on a patient's bill. OPEN → PAID, or VOID when what it was for is cancelled.
 */
@Entity
@Table(name = "charge")
@Getter
@Setter
@NoArgsConstructor
public class Charge {

	public enum Kind {

		VISIT, LAB, MEDICINE, BED_NIGHT, THEATRE_HOUR, AMBULANCE

	}

	public enum Status {

		OPEN, PAID, VOID,

		/** The patient's scheme pays all of it; nothing is left for the patient. */
		COVERED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private UUID patientId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 12)
	private Kind kind;

	@Column(nullable = false, updatable = false, length = 160)
	private String description;

	@Column(nullable = false, updatable = false)
	private int quantity;

	@Column(nullable = false, updatable = false)
	private long unitKobo;

	@Column(nullable = false, updatable = false)
	private long amountKobo;

	@Column(nullable = false, updatable = false, length = 20)
	private String sourceType;

	@Column(nullable = false, updatable = false)
	private UUID sourceId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 8)
	private Status status;

	private UUID paymentId;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime createdAt;

	private OffsetDateTime voidedAt;

	/** Taken off by the admin, with a reason. amountKobo is what is left to pay. */
	private long discountKobo;

	private String discountReason;

	private UUID discountedBy;

	private OffsetDateTime discountedAt;

	/** The HMO or NHIA scheme paying part of this line, and the enrolee number used. */
	private UUID hmoId;

	private long hmoKobo;

	private String hmoEnrolee;

}
