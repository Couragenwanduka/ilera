package com.hospitalManagement.demo.pharmacy;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/** The ward cupboards: the pharmacy sends stock, nurses and the pharmacy count it. */
@RestController
public class CupboardController {

	private final CupboardService service;

	private final CurrentUserService currentUser;

	public CupboardController(CupboardService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/wards/{wardId}/cupboard")
	public List<CupboardService.Line> cupboard(@PathVariable UUID wardId) {
		as(Set.of(Role.NURSE, Role.DOCTOR, Role.PHARMACIST), "This is for the ward and the pharmacy.");
		return service.cupboard(wardId);
	}

	@GetMapping("/api/wards/{wardId}/cupboard/{medicineId}/moves")
	public List<CupboardService.Move> moves(@PathVariable UUID wardId, @PathVariable UUID medicineId) {
		as(Set.of(Role.NURSE, Role.PHARMACIST), "This is for the ward's nurses and the pharmacy.");
		return service.moves(wardId, medicineId);
	}

	@PostMapping("/api/wards/{wardId}/cupboard/issue")
	public List<CupboardService.Line> issue(@PathVariable UUID wardId, @RequestBody @Valid CupboardService.Issue in) {
		UUID by = as(Set.of(Role.PHARMACIST), "Only the pharmacy sends medicines to the wards.");
		return service.issue(wardId, in, by);
	}

	@PutMapping("/api/wards/{wardId}/cupboard/{medicineId}/count")
	public List<CupboardService.Line> count(@PathVariable UUID wardId, @PathVariable UUID medicineId,
			@RequestBody @Valid CupboardService.Count in) {
		UUID by = as(Set.of(Role.NURSE, Role.PHARMACIST), "Nurses and the pharmacy count the cupboard.");
		return service.count(wardId, medicineId, in, by);
	}

	private UUID as(Set<Role> roles, String why) {
		SignedInUser me = currentUser.signedIn();
		if (!roles.contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, why);
		}
		return me.getId();
	}

}
