package com.hospitalManagement.demo.pharmacy;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.patients.Patient;

import jakarta.persistence.CascadeType;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Medicines a doctor prescribed. NEW → PREPARING → READY → COLLECTED, or CANCELLED.
 * The person who marks it ready is not the person who prepared it.
 */
@Entity
@Table(name = "prescription")
@Getter
@Setter
@NoArgsConstructor
public class Prescription {

	public enum Status {

		NEW, PREPARING, READY, COLLECTED, CANCELLED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	/** RX-00001: on the bag and the pickup text. The database gives it out. */
	@org.hibernate.annotations.Generated(event = org.hibernate.generator.EventType.INSERT)
	@Column(insertable = false, updatable = false)
	private String reference;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "patient_id", nullable = false, updatable = false)
	private Patient patient;

	@Column(updatable = false)
	private UUID visitId;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "prescribed_by", nullable = false, updatable = false)
	private Doctor prescribedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime prescribedAt;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 12)
	private Status status;

	private UUID preparedBy;

	private OffsetDateTime preparingAt;

	private UUID checkedBy;

	private OffsetDateTime readyAt;

	private UUID handedBy;

	private OffsetDateTime collectedAt;

	private OffsetDateTime cancelledAt;

	@OneToMany(mappedBy = "prescription", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("position")
	private List<PrescriptionItem> items = new ArrayList<>();

}
