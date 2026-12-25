package com.hospitalManagement.demo.consent;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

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

/** One yes or no from a patient. Rows are only ever added; the latest per kind counts. */
@Entity
@Table(name = "patient_consent")
@Getter
@Setter
@NoArgsConstructor
public class PatientConsent {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private UUID patientId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 30)
	private ConsentKind kind;

	@Column(nullable = false, updatable = false)
	private boolean granted;

	/** Which version of the consent text the patient saw, e.g. "2026-12". */
	@Column(nullable = false, updatable = false, length = 20)
	private String wording;

	/** The patient, or the admin who recorded a paper form for them. */
	@Column(nullable = false, updatable = false)
	private UUID recordedBy;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private OffsetDateTime recordedAt;

}
