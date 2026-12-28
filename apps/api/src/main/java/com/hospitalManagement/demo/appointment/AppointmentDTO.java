package com.hospitalManagement.demo.appointment;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AppointmentDTO {

	private UUID id;

	@NotNull(message = "Patients id required")
	private UUID patientId;

	@NotNull(message = "Doctor's id required")
	private UUID doctorId;

	private String doctorName;

	private String patientName;

	private String doctorSpecialization;

	/** The clinic the patient booked, e.g. Heart: the name patients see. */
	private String doctorDepartment;

	@NotNull(message = "Appointment date is required")
	@Future(message = "Appointment date must be in the future")
	private LocalDate appointmentDate;

	@NotNull(message = "Appoiment time is required")
	private LocalTime appointmentTime;

	@NotBlank(message = "Reason is required")
	private String reason;

	private String meetingLink;

	private AppointmentStatus status;

	private LocalDateTime createdAt;

}
