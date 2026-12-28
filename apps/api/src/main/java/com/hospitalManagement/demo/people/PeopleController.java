package com.hospitalManagement.demo.people;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;

import jakarta.validation.Valid;

/**
 * The admin's staff list and setup codes (ADMIN only, by SecurityConfig), and the one
 * public step: choosing a PIN.
 */
@RestController
public class PeopleController {

	private final PeopleService service;

	private final CurrentUserService currentUser;

	public PeopleController(PeopleService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	/** For the second person on a check. Doctors, nurses and the admin desk. */
	@GetMapping("/api/colleagues")
	public java.util.List<PeopleService.Colleague> colleagues() {
		return service.colleagues();
	}

	@GetMapping("/api/admin/people")
	public PeopleService.Directory directory() {
		return service.directory();
	}

	@PostMapping("/api/admin/people")
	@ResponseStatus(HttpStatus.CREATED)
	public PeopleService.Added add(@RequestBody @Valid PeopleService.NewPerson in) {
		return service.add(in, currentUser.signedIn().getId());
	}

	@PostMapping("/api/admin/people/{role}/{id}/setup-code")
	public PeopleService.SetupCode setupCode(@PathVariable Role role, @PathVariable UUID id) {
		return service.setupCode(role, id, currentUser.signedIn().getId());
	}

	@PostMapping("/api/admin/people/staff/{id}/off")
	public PeopleService.Person off(@PathVariable UUID id) {
		return service.setActive(id, false);
	}

	@PostMapping("/api/admin/people/staff/{id}/on")
	public PeopleService.Person on(@PathVariable UUID id) {
		return service.setActive(id, true);
	}

	/** No sign-in: the new staff member has no PIN yet. */
	@PostMapping("/api/auth/staff-setup")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void useCode(@RequestBody @Valid PeopleService.UseCode in) {
		service.useCode(in);
	}

}
