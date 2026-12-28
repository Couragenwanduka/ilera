package com.hospitalManagement.demo.emergency;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;

import jakarta.validation.Valid;

/** The night on-call list: doctors, nurses and the admin read it; the admin sets it. */
@RestController
@RequestMapping("/api/on-call")
public class OnCallController {

	private final OnCallService service;

	private final CurrentUserService currentUser;

	public OnCallController(OnCallService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping
	public OnCallService.Rota rota() {
		Role r = currentUser.signedIn().getRole();
		if (r != Role.ADMIN && r != Role.DOCTOR && r != Role.NURSE) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return service.rota();
	}

	@PutMapping
	public ResponseEntity<OnCallService.Rota> set(@Valid @RequestBody OnCallService.SetNight in) {
		var me = currentUser.signedIn();
		if (me.getRole() != Role.ADMIN) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return ResponseEntity.ok(service.set(in, me.getId()));
	}

}
