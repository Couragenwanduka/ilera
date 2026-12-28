package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Something the patient reacts badly to. Every screen that shows the patient shows these.
 */
@Entity
@Table(name = "patient_allergy")
@Getter
@Setter
@NoArgsConstructor
public class PatientAllergy {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private UUID patientId;

	@Column(nullable = false, length = 120)
	private String substance;

	private String reaction;

	@Column(nullable = false, updatable = false)
	private UUID recordedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime recordedAt;

}
