package com.hospitalManagement.demo.operations;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.Valid;

/** The admin's day. ADMIN only (SecurityConfig, /api/admin/**). */
@RestController
@RequestMapping("/api/admin")
public class OperationsController {

	private final OperationsService operations;

	private final ActivityService activity;

	private final Clock clock;

	public OperationsController(OperationsService operations, ActivityService activity, Clock clock) {
		this.operations = operations;
		this.activity = activity;
		this.clock = clock;
	}

	@GetMapping("/overview")
	public OperationsService.Overview overview() {
		return operations.overview();
	}

	@GetMapping("/visits")
	public List<OperationsService.VisitRow> visits(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day) {
		return operations.visits(day == null ? today() : day);
	}

	@PostMapping("/appointments/{id}/move")
	public OperationsService.VisitRow move(@PathVariable UUID id, @RequestBody @Valid OperationsService.Move in) {
		AuditFilter.markPatient(operations.patientOfAppointment(id));
		return operations.move(id, in);
	}

	@GetMapping("/accounts")
	public OperationsService.Accounts accounts(@RequestParam(required = false) String q,
			@RequestParam(defaultValue = "0") int page) {
		return operations.accounts(q, page);
	}

	@GetMapping("/roles")
	public List<OperationsService.Rule> roles() {
		return operations.roles();
	}

	@GetMapping("/activity")
	public ActivityService.Day activity(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day,
			@RequestParam(required = false) ActivityService.Kind kind, @RequestParam(required = false) UUID patientId) {
		return activity.day(day == null ? today() : day, kind, patientId);
	}

	@GetMapping("/activity.csv")
	public ResponseEntity<String> activityCsv(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day) {
		LocalDate d = day == null ? today() : day;
		return ResponseEntity.ok()
			.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ilera-activity-" + d + ".csv\"")
			.contentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
			.body(activity.csv(d));
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

}
