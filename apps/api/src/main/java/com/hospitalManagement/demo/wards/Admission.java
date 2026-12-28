package com.hospitalManagement.demo.wards;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.patients.Patient;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A stay on a ward. REQUESTED → ADMITTED (bed given) → DISCHARGED, or CANCELLED. */
@Entity
@Table(name = "admission")
@Getter
@Setter
@NoArgsConstructor
public class Admission {

	public enum Status {

		REQUESTED, ADMITTED, DISCHARGED, CANCELLED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "patient_id", nullable = false, updatable = false)
	private Patient patient;

	@Column(updatable = false)
	private UUID visitId;

	@Column(nullable = false, updatable = false)
	private UUID wardId;

	private UUID bedId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 12)
	private Status status;

	@Column(nullable = false, updatable = false, length = 500)
	private String reason;

	/** One instruction per line. */
	@Column(updatable = false, length = 1000)
	private String carePlan;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "requested_by", nullable = false, updatable = false)
	private Doctor requestedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime requestedAt;

	private UUID bedGivenBy;

	private OffsetDateTime admittedAt;

	private UUID dischargedBy;

	private OffsetDateTime dischargedAt;

	@Column(length = 2000)
	private String dischargeSummary;

	private OffsetDateTime cancelledAt;

	/**
	 * The checklist at discharge: AT_PHARMACY or NONE; BOOKED or NOT_NEEDED; FAMILY,
	 * TRANSPORT or OWN_WAY.
	 */
	@Column(length = 12)
	private String dischargeMeds;

	@Column(length = 12)
	private String dischargeFollowUp;

	@Column(length = 12)
	private String dischargeHome;

	/**
	 * The doctor's guess at admission of when the patient goes home. Optional; used by
	 * the bed forecast.
	 */
	private java.time.LocalDate expectedDischarge;

}
