package com.hospitalManagement.demo.referrals;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;

import jakarta.validation.Valid;

/** Referrals between clinics. Doctors only (SecurityConfig). */
@RestController
@RequestMapping("/api/referrals")
public class ReferralController {

	private final ReferralService service;

	private final CurrentUserService currentUser;

	public ReferralController(ReferralService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping
	public ReferralService.Board board() {
		return service.board(me());
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ReferralService.Referral send(@RequestBody @Valid ReferralService.NewReferral in) {
		AuditFilter.markPatient(in.patientId());
		return service.send(in, me());
	}

	@PostMapping("/{id}/accept")
	public ReferralService.Referral accept(@PathVariable UUID id) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.accept(id, me());
	}

	@PostMapping("/{id}/decline")
	public ReferralService.Referral decline(@PathVariable UUID id, @RequestBody @Valid ReferralService.Decline in) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.decline(id, in, me());
	}

	@PostMapping("/{id}/book")
	public ReferralService.Referral book(@PathVariable UUID id, @RequestBody @Valid ReferralService.Book in) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.book(id, in, me());
	}

	@PostMapping("/{id}/letter")
	public ReferralService.Referral letter(@PathVariable UUID id, @RequestBody @Valid ReferralService.Letter in) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.letter(id, in, me());
	}

	@PostMapping("/{id}/cancel")
	public ReferralService.Referral cancel(@PathVariable UUID id) {
		AuditFilter.markPatient(service.patientOf(id));
		return service.cancel(id, me());
	}

	private UUID me() {
		return currentUser.signedIn().getId();
	}

}
