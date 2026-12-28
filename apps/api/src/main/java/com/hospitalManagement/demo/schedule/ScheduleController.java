package com.hospitalManagement.demo.schedule;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.security.CurrentUserService;

import jakarta.validation.Valid;

/** The signed-in doctor's own week and time off. Doctors only (SecurityConfig). */
@RestController
@RequestMapping("/api/schedule")
public class ScheduleController {

	private final ScheduleService service;

	private final CurrentUserService currentUser;

	public ScheduleController(ScheduleService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/week")
	public ScheduleService.Week week(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day) {
		return service.week(me(), day);
	}

	@PostMapping("/time-off")
	@ResponseStatus(HttpStatus.CREATED)
	public ScheduleService.TimeOff addTimeOff(@RequestBody @Valid ScheduleService.NewTimeOff in) {
		return service.addTimeOff(me(), in);
	}

	@DeleteMapping("/time-off/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeTimeOff(@PathVariable UUID id) {
		service.removeTimeOff(me(), id);
	}

	private UUID me() {
		return currentUser.signedIn().getId();
	}

}
