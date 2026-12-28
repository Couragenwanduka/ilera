package com.hospitalManagement.demo.auth;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.audit.AuditFilter;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Public: a patient who forgot their password. */
@RestController
public class PasswordResetController {

	public record Ask(@NotBlank @Email @Size(max = 160) String email) {
	}

	public record Reset(@NotBlank @Size(max = 100) String token, @NotBlank String password) {
	}

	private final PasswordResetService service;

	public PasswordResetController(PasswordResetService service) {
		this.service = service;
	}

	/** Always 202, whether or not the email has an account. */
	@PostMapping("/api/auth/password-reset")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public void ask(@RequestBody @Valid Ask in) {
		service.ask(in.email());
	}

	@PostMapping("/api/auth/password-reset/confirm")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void reset(@RequestBody @Valid Reset in) {
		AuditFilter.markPatient(service.reset(in.token(), in.password()));
	}

}
