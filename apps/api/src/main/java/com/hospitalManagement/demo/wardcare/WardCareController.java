package com.hospitalManagement.demo.wardcare;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;
import com.hospitalManagement.demo.visits.VisitViews;

import jakarta.validation.Valid;

/** Ward care for doctors and nurses. The admin manages beds but does not see this. */
@RestController
public class WardCareController {

	private final WardCareService service;

	private final CurrentUserService currentUser;

	public WardCareController(WardCareService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@PostMapping("/api/admissions/{id}/obs")
	@ResponseStatus(HttpStatus.CREATED)
	public WardCareService.Obs recordObs(@PathVariable UUID id, @RequestBody @Valid VisitViews.NewReading in) {
		UUID by = clinical();
		AuditFilter.markPatient(service.patientOf(id));
		return service.recordObs(id, in, by);
	}

	/**
	 * How often this patient's obs are due: every 1, 2, 4, 6, 8, 12 or 24 hours, or null
	 * to clear.
	 */
	@PutMapping("/api/admissions/{id}/obs-every")
	public void setObsEvery(@PathVariable UUID id, @RequestBody WardCareService.ObsEvery in) {
		UUID by = clinical();
		AuditFilter.markPatient(service.patientOf(id));
		service.setObsEvery(id, in.everyHours(), by);
	}

	@GetMapping("/api/admissions/{id}/obs")
	public List<WardCareService.Obs> obs(@PathVariable UUID id) {
		clinical();
		AuditFilter.markPatient(service.patientOf(id));
		return service.obs(id);
	}

	@PostMapping("/api/admissions/{id}/meds")
	@ResponseStatus(HttpStatus.CREATED)
	public WardCareService.Order order(@PathVariable UUID id, @RequestBody @Valid WardCareService.NewOrder in) {
		UUID doctor = only(Role.DOCTOR, "Only doctors order medicines.");
		AuditFilter.markPatient(service.patientOf(id));
		return service.order(id, in, doctor);
	}

	@GetMapping("/api/admissions/{id}/meds")
	public List<WardCareService.Order> orders(@PathVariable UUID id) {
		clinical();
		AuditFilter.markPatient(service.patientOf(id));
		return service.ordersFor(id);
	}

	@PostMapping("/api/ward-meds/{orderId}/stop")
	public WardCareService.Order stop(@PathVariable UUID orderId) {
		UUID doctor = only(Role.DOCTOR, "Only doctors stop medicines.");
		AuditFilter.markPatient(service.patientOfOrder(orderId));
		return service.stop(orderId, doctor);
	}

	@PostMapping("/api/ward-meds/{orderId}/doses")
	@ResponseStatus(HttpStatus.CREATED)
	public WardCareService.Dose dose(@PathVariable UUID orderId, @RequestBody @Valid WardCareService.NewDose in) {
		UUID nurse = only(Role.NURSE, "Nurses give medicines on the ward.");
		AuditFilter.markPatient(service.patientOfOrder(orderId));
		return service.recordDose(orderId, in, nurse);
	}

	/** An as-needed dose, within the doctor's gap and daily most. */
	@PostMapping("/api/ward-meds/{orderId}/prn-doses")
	@ResponseStatus(HttpStatus.CREATED)
	public WardCareService.PrnLine prnDose(@PathVariable UUID orderId,
			@RequestBody @Valid WardCareService.NewPrnDose in) {
		UUID nurse = only(Role.NURSE, "Nurses give medicines on the ward.");
		AuditFilter.markPatient(service.patientOfOrder(orderId));
		return service.givePrn(orderId, in, nurse);
	}

	@GetMapping("/api/wards/{wardId}/prn")
	public List<WardCareService.PrnLine> prn(@PathVariable UUID wardId) {
		clinical();
		return service.prn(wardId);
	}

	@GetMapping("/api/wards/{wardId}/round")
	public WardCareService.Round round(@PathVariable UUID wardId, @RequestParam(required = false) String time) {
		clinical();
		return service.round(wardId, time);
	}

	@GetMapping("/api/wards/{wardId}/handover")
	public List<WardCareService.HandoverPatient> handover(@PathVariable UUID wardId) {
		clinical();
		return service.handover(wardId);
	}

	@PutMapping("/api/admissions/{id}/handover")
	public WardCareService.HandoverPatient writeNote(@PathVariable UUID id,
			@RequestBody @Valid WardCareService.Note in) {
		UUID by = clinical();
		AuditFilter.markPatient(service.patientOf(id));
		return service.writeNote(id, in, by);
	}

	@GetMapping("/api/tasks")
	public List<WardCareService.Task> tasks(@RequestParam(required = false) UUID wardId) {
		clinical();
		return service.tasks(wardId);
	}

	@PostMapping("/api/tasks")
	@ResponseStatus(HttpStatus.CREATED)
	public WardCareService.Task addTask(@RequestBody @Valid WardCareService.NewTask in) {
		return service.addTask(in, clinical());
	}

	@PostMapping("/api/tasks/{id}/done")
	public WardCareService.Task done(@PathVariable UUID id) {
		return service.markTask(id, true, clinical());
	}

	@PostMapping("/api/tasks/{id}/reopen")
	public WardCareService.Task reopen(@PathVariable UUID id) {
		return service.markTask(id, false, clinical());
	}

	@GetMapping("/api/nurse/shift")
	public WardCareService.Shift shift() {
		clinical();
		return service.shift();
	}

	private UUID clinical() {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.NURSE && me.getRole() != Role.DOCTOR) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is for the ward's doctors and nurses.");
		}
		return me.getId();
	}

	private UUID only(Role role, String why) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != role) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, why);
		}
		return me.getId();
	}

}
