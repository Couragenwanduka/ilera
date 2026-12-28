package com.hospitalManagement.demo.operations;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/** The counts in the signed-in person's staff menu. */
@RestController
public class MenuCountsController {

	/**
	 * window is the pharmacy window's hours, for pharmacists, or null when none are set.
	 * critical is the doctor's unseen critical lab values, shown as an alert on every
	 * screen.
	 */
	public record MenuCounts(Map<String, Integer> counts, MenuCountsService.Hospital hospital,
			PharmacyWindowService.Window window, List<MenuCountsService.CriticalResult> critical) {
	}

	private final MenuCountsService service;

	private final PharmacyWindowService window;

	private final CurrentUserService currentUser;

	public MenuCountsController(MenuCountsService service, PharmacyWindowService window,
			CurrentUserService currentUser) {
		this.service = service;
		this.window = window;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/menu-counts")
	public MenuCounts counts() {
		SignedInUser u = currentUser.signedIn();
		return switch (u.getRole()) {
			case DOCTOR -> new MenuCounts(service.doctor(u.getId()), null, null, service.critical(u.getId()));
			case NURSE -> new MenuCounts(service.nurse(), null, null, List.of());
			case PHARMACIST -> new MenuCounts(service.pharmacist(), null, window.get().orElse(null), List.of());
			case ADMIN -> new MenuCounts(service.admin(), service.hospital(), null, List.of());
			case LAB -> new MenuCounts(service.lab(), null, null, List.of());
			default -> throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role has no menu counts.");
		};
	}

	/** A pharmacist sets the window's hours. */
	@PutMapping("/api/pharmacy/window")
	public PharmacyWindowService.Window setWindow(@Valid @RequestBody PharmacyWindowService.NewWindow in) {
		SignedInUser u = currentUser.signedIn();
		if (u.getRole() != Role.PHARMACIST) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a pharmacist sets the window hours.");
		}
		return window.set(in, u.getId());
	}

}
