package com.hospitalManagement.demo.operations;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.SignedInUser;

/** The counts in the signed-in person's staff menu. */
@RestController
public class MenuCountsController {

	public record MenuCounts(Map<String, Integer> counts, MenuCountsService.Hospital hospital) {
	}

	private final MenuCountsService service;

	private final CurrentUserService currentUser;

	public MenuCountsController(MenuCountsService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/menu-counts")
	public MenuCounts counts() {
		SignedInUser u = currentUser.signedIn();
		return switch (u.getRole()) {
			case DOCTOR -> new MenuCounts(service.doctor(u.getId()), null);
			case NURSE -> new MenuCounts(service.nurse(), null);
			case PHARMACIST -> new MenuCounts(service.pharmacist(), null);
			case ADMIN -> new MenuCounts(service.admin(), service.hospital());
			case LAB -> new MenuCounts(service.lab(), null);
			default -> throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role has no menu counts.");
		};
	}

}
