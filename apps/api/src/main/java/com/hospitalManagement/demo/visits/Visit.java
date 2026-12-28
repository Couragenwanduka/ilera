package com.hospitalManagement.demo.visits;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.hospitalManagement.demo.appointment.Appointment;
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
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One trip to the clinic, from check-in to the doctor finishing. */
@Entity
@Table(name = "visit")
@Getter
@Setter
@NoArgsConstructor
public class Visit {

	public enum Kind {

		BOOKED, WALK_IN

	}

	/**
	 * How soon they should be seen. FIRST goes to the top of the queue and the doctor is
	 * told.
	 */
	public enum Priority {

		ROUTINE, SOON, FIRST

	}

	/**
	 * WAITING: here. READY: vitals sent to the doctor. LEFT: went home before being seen.
	 */
	public enum Status {

		WAITING, READY, WITH_DOCTOR, DONE, LEFT

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "patient_id", nullable = false, updatable = false)
	private Patient patient;

	@OneToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "appointment_id", updatable = false)
	private Appointment appointment;

	/** The booked doctor, or for a walk-in whoever starts seeing them. */
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "doctor_id")
	private Doctor doctor;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 10)
	private Kind kind;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Priority priority;

	@Column(columnDefinition = "text")
	private String reason;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Status status;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime arrivedAt;

	private OffsetDateTime seenAt;

	private OffsetDateTime finishedAt;

	@Column(nullable = false, updatable = false)
	private UUID checkedInBy;

}
