package com.hospitalManagement.demo.theatre;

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

/** A booked surgery. BOOKED → IN_THEATRE (all checks ticked) → DONE, or CANCELLED. */
@Entity
@Table(name = "surgery")
@Getter
@Setter
@NoArgsConstructor
public class Surgery {

	public enum Urgency {

		TODAY, WEEK, PLANNED

	}

	public enum Status {

		BOOKED, IN_THEATRE, DONE, CANCELLED

	}

	/** Ticked before every surgery, emergencies included. */
	public enum Check {

		CONSENT, FASTING, BLOOD, ALLERGY_BAND, ANAESTHETIST, SITE_MARKED

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "patient_id", nullable = false, updatable = false)
	private Patient patient;

	@Column(nullable = false, updatable = false, length = 160)
	private String procedure;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 10)
	private Urgency urgency;

	@Column(nullable = false)
	private UUID theatreId;

	@Column(nullable = false)
	private OffsetDateTime startsAt;

	@Column(nullable = false)
	private OffsetDateTime endsAt;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "surgeon_id", nullable = false, updatable = false)
	private Doctor surgeon;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 12)
	private Status status;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime bookedAt;

	private OffsetDateTime startedAt;

	private OffsetDateTime finishedAt;

	private OffsetDateTime cancelledAt;

}
