package com.hospitalManagement.demo.visits;

import java.math.BigDecimal;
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

/** One set of readings for a visit. Rows are only added; the latest counts. */
@Entity
@Table(name = "vital_signs")
@Getter
@Setter
@NoArgsConstructor
public class VitalSigns {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	/** Set for a clinic reading; null for ward obs, which have admissionId instead. */
	@Column(updatable = false)
	private UUID visitId;

	@Column(updatable = false)
	private UUID admissionId;

	/** Set for a reading in emergency. */
	@Column(updatable = false)
	private UUID erCaseId;

	/**
	 * Null only in emergency, for someone not yet known; set when their record is linked.
	 */
	@Column
	private UUID patientId;

	private Integer systolic;

	private Integer diastolic;

	private Integer pulse;

	@Column(precision = 4, scale = 1)
	private BigDecimal temperature;

	private Integer spo2;

	private Integer respRate;

	/** Breathing supplemental oxygen while the reading was taken. Null: not asked. */
	private Boolean onOxygen;

	/** ACVPU. Null: not asked. */
	@Enumerated(EnumType.STRING)
	@Column(length = 20)
	private Consciousness consciousness;

	@Column(name = "weight_kg", precision = 5, scale = 1)
	private BigDecimal weightKg;

	/** A short note for the doctor: what the nurse saw. */
	@Column(columnDefinition = "text")
	private String note;

	/** false: a draft the nurse will finish later. true: the doctor can see it. */
	@Column(nullable = false)
	private boolean sent;

	@Column(nullable = false, updatable = false)
	private UUID recordedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime recordedAt;

	/** ACVPU: alert, new confusion, responds to voice, responds to pain, unresponsive. */
	public enum Consciousness {

		ALERT, NEW_CONFUSION, VOICE, PAIN, UNRESPONSIVE

	}

}
