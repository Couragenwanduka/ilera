package com.hospitalManagement.demo.forecasts;

import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;

/** Ops forecasts. Each one goes to the people who plan with it. */
@RestController
@RequestMapping("/api/forecasts")
public class ForecastController {

	private final ForecastService service;

	private final CurrentUserService currentUser;

	public ForecastController(ForecastService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/stock")
	public ForecastViews.Stock stock() {
		only(Set.of(Role.PHARMACIST, Role.ADMIN), "The pharmacy and the admin see the stock forecast.");
		return service.stock();
	}

	@GetMapping("/beds")
	public ForecastViews.Beds beds() {
		only(Set.of(Role.NURSE, Role.DOCTOR, Role.ADMIN), "Clinical staff and the admin see the bed forecast.");
		return service.beds();
	}

	/**
	 * Names and hospital numbers only: the desk looks up how to reach the patient in the
	 * record.
	 */
	@GetMapping("/missed")
	public ForecastViews.Missed missed() {
		only(Set.of(Role.NURSE, Role.ADMIN), "The front desk and the admin see the reminder list.");
		return service.missed();
	}

	/**
	 * The desk sends a visit's text reminder now, instead of waiting for the evening
	 * before. One text per visit, and only to patients who said yes to reminders.
	 */
	@org.springframework.web.bind.annotation.PostMapping("/missed/{appointmentId}/text")
	public ForecastViews.Booking text(
			@org.springframework.web.bind.annotation.PathVariable java.util.UUID appointmentId) {
		only(Set.of(Role.NURSE, Role.ADMIN), "The front desk and the admin send reminders.");
		return service.textReminder(appointmentId);
	}

	private void only(Set<Role> roles, String why) {
		if (!roles.contains(currentUser.signedIn().getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, why);
		}
	}

}
