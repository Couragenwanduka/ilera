package com.hospitalManagement.demo.lab;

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

/** One test a doctor asked for. ORDERED → COLLECTED → RESULTED → SIGNED, or CANCELLED. */
@Entity
@Table(name = "lab_order")
@Getter
@Setter
@NoArgsConstructor
public class LabOrder {

	public enum Priority {

		ROUTINE, URGENT

	}

	public enum Status {

		ORDERED, COLLECTED, RESULTED, SIGNED, CANCELLED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	/** LAB-00001: on the tube and the report. The database gives it out. */
	@org.hibernate.annotations.Generated(event = org.hibernate.generator.EventType.INSERT)
	@Column(insertable = false, updatable = false)
	private String reference;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "patient_id", nullable = false, updatable = false)
	private Patient patient;

	@Column(updatable = false)
	private UUID visitId;

	@Column(nullable = false, updatable = false, length = 20)
	private String testCode;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Priority priority;

	@Column(length = 500)
	private String note;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 12)
	private Status status;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "ordered_by", nullable = false, updatable = false)
	private Doctor orderedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime orderedAt;

	private UUID collectedBy;

	private OffsetDateTime collectedAt;

	private OffsetDateTime cancelledAt;

}
