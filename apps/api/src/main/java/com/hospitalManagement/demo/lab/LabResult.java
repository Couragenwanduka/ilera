package com.hospitalManagement.demo.lab;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * The lab's report for one order, and the doctor's sign-off. Patients see it only once
 * signed.
 */
@Entity
@Table(name = "lab_result")
@Getter
@Setter
@NoArgsConstructor
public class LabResult {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, unique = true, updatable = false)
	private UUID orderId;

	@Column(length = 1000)
	private String summary;

	@Column(nullable = false, updatable = false)
	private UUID reportedBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime reportedAt;

	private UUID signedBy;

	private OffsetDateTime signedAt;

	/** What the patient reads, written by the doctor who signs. */
	@Column(columnDefinition = "text")
	private String patientMessage;

	@OneToMany(mappedBy = "result", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("position")
	private List<LabResultValue> values = new ArrayList<>();

}
