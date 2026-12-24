package com.hospitalManagement.demo.appointment;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUser;
import com.hospitalManagement.demo.security.CurrentUserService;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

	private final AppointmentService appointmentService;

	private final CurrentUserService currentUserService;

	public AppointmentController(AppointmentService appointmentService, CurrentUserService currentUserService) {
		this.appointmentService = appointmentService;
		this.currentUserService = currentUserService;
	}

	/** Patients may only book for themselves. Staff may book for anyone. */
	@PostMapping
	public ResponseEntity<AppointmentDTO> createAppointment(@RequestBody @Valid AppointmentDTO dto) {
		requireSelfIfPatient(dto.getPatientId());
		return ResponseEntity.status(HttpStatus.CREATED).body(appointmentService.createAppointment(dto));
	}

	@GetMapping("/{id}")
	public ResponseEntity<AppointmentDTO> getAppointmentById(@PathVariable UUID id) {
		AppointmentDTO dto = appointmentService.getAppointmentById(id);
		requireSelfIfPatient(dto.getPatientId());
		return ResponseEntity.ok(dto);
	}

	@GetMapping("/patient/{patientId}")
	public ResponseEntity<Page<AppointmentDTO>> getPatientAppointments(@PathVariable UUID patientId,
			Pageable pageable) {
		requireSelfIfPatient(patientId);
		return ResponseEntity.ok(appointmentService.getPatientsAppointments(patientId, pageable));
	}

	/** Full bookings with patient names: staff only (see SecurityConfig). */
	@GetMapping("/doctor/{doctorId}")
	public ResponseEntity<Page<AppointmentDTO>> getDoctorAppointments(@PathVariable UUID doctorId,
			Pageable pageable) {
		return ResponseEntity.ok(appointmentService.getDoctorsAppointment(doctorId, pageable));
	}

	/** Times already taken, for the booking screen. No patient details. */
	@GetMapping("/doctor/{doctorId}/booked")
	public ResponseEntity<List<BookedSlot>> getBookedSlots(@PathVariable UUID doctorId,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
		if (to.isBefore(from) || from.plusDays(31).isBefore(to)) {
			throw new IllegalArgumentException("Pick a range of up to 31 days");
		}
		return ResponseEntity.ok(appointmentService.getBookedSlots(doctorId, from, to));
	}

	@PatchMapping("/{id}/confirm")
	public ResponseEntity<AppointmentDTO> confirmAppointment(@PathVariable UUID id) {
		return ResponseEntity.ok(appointmentService.confirmApppointment(id));
	}

	@PatchMapping("/{id}/cancel")
	public ResponseEntity<AppointmentDTO> cancelAppointment(@PathVariable UUID id) {
		requireSelfIfPatient(appointmentService.getAppointmentById(id).getPatientId());
		return ResponseEntity.ok(appointmentService.cancelAppointment(id));
	}

	@PatchMapping("/{id}/complete")
	public ResponseEntity<AppointmentDTO> completeAppointment(@PathVariable UUID id) {
		return ResponseEntity.ok(appointmentService.completeAppointment(id));
	}

	private void requireSelfIfPatient(UUID patientId) {
		CurrentUser me = currentUserService.get();
		if (me.isPatient() && !me.id().equals(patientId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN);
		}
	}

}
