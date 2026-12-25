package com.hospitalManagement.demo.ambulance;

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
 * One emergency: NEW → DISPATCHED → ON_SCENE → TRANSPORTING → AT_HOSPITAL → CLOSED, or
 * CANCELLED / PASSED_ON (to the state service or a partner) before the door.
 */
@Entity
@Table(name = "ambulance_job")
@Getter
@Setter
@NoArgsConstructor
public class AmbulanceJob {

	public enum Source {

		CALL, APP

	}

	public enum Priority {

		RED, AMBER, GREEN

	}

	public enum Status {

		NEW, DISPATCHED, ON_SCENE, TRANSPORTING, AT_HOSPITAL, CLOSED, CANCELLED, PASSED_ON;

		public boolean live() {
			return this == NEW || this == DISPATCHED || this == ON_SCENE || this == TRANSPORTING || this == AT_HOSPITAL;
		}

		public boolean vanOut() {
			return this == DISPATCHED || this == ON_SCENE || this == TRANSPORTING || this == AT_HOSPITAL;
		}

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	/** JOB-00001. The database gives it out. */
	@org.hibernate.annotations.Generated(event = org.hibernate.generator.EventType.INSERT)
	@Column(insertable = false, updatable = false)
	private String reference;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 6)
	private Source source;

	@Enumerated(EnumType.STRING)
	@Column(length = 6)
	private Priority priority;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 14)
	private Status status;

	@Column(nullable = false)
	private String complaint;

	private UUID patientId;

	private String patientDescription;

	private String callerName;

	private String callerPhone;

	@Column(nullable = false)
	private String locationText;

	private Double latitude;

	private Double longitude;

	@Column(nullable = false)
	private String destination;

	private UUID ambulanceId;

	private UUID takenBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime createdAt;

	private OffsetDateTime dispatchedAt;

	private OffsetDateTime onSceneAt;

	private OffsetDateTime transportingAt;

	private OffsetDateTime atHospitalAt;

	private OffsetDateTime closedAt;

	private String closeReason;

	private String handoverMechanism;

	private String handoverInjuries;

	private String handoverSigns;

	private String handoverTreatment;

	private UUID acceptedBy;

}
