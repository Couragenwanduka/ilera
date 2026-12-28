package com.hospitalManagement.demo.visits;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/** The patient says they are on the way; the doctor sees who is coming today. */
@RestController
public class OnTheWayController {

	private final OnTheWayService service;

	private final CurrentUserService currentUser;

	public OnTheWayController(OnTheWayService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/me/on-the-way")
	public List<OnTheWayService.MyVisit> mine() {
		return service.mine(patient());
	}

	@PostMapping("/api/me/on-the-way/{appointmentId}")
	public OnTheWayService.MyVisit reply(@PathVariable UUID appointmentId,
			@RequestBody @Valid OnTheWayService.NewReply in) {
		return service.reply(patient(), appointmentId, in);
	}

	/**
	 * A doctor sees their own patients; the clinic nurses see everyone still to come
	 * today.
	 */
	@GetMapping("/api/visits/on-the-way")
	public List<OnTheWayService.Coming> coming() {
		SignedInUser u = currentUser.signedIn();
		if (u.getRole() == Role.DOCTOR) {
			return service.coming(u.getId());
		}
		if (u.getRole() == Role.NURSE) {
			return service.coming(null);
		}
		throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
	}

	private UUID patient() {
		UUID id = require(Role.PATIENT).getId();
		AuditFilter.markPatient(id);
		return id;
	}

	private SignedInUser require(Role role) {
		SignedInUser u = currentUser.signedIn();
		if (u.getRole() != role) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return u;
	}

}
