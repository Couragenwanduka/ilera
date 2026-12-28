package com.hospitalManagement.demo.me;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.ambulance.AmbulanceViews;
import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.auth.LoginResponse;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/**
 * The patient app, plus the staff side of a procedure consent and the desk's family
 * links.
 */
@RestController
public class MeController {

	private final MeService me;

	private final CurrentUserService currentUser;

	private final JwtUtil jwt;

	public MeController(MeService me, CurrentUserService currentUser, JwtUtil jwt) {
		this.me = me;
		this.currentUser = currentUser;
		this.jwt = jwt;
	}

	/** Public: a new patient makes their own account and is signed in. */
	@PostMapping("/api/auth/sign-up")
	@ResponseStatus(HttpStatus.CREATED)
	public LoginResponse signUp(@RequestBody @Valid MeService.SignUp in) {
		Patient p = me.signUp(in);
		AuditFilter.markPatient(p.getId());
		String role = Role.PATIENT.authority();
		return new LoginResponse(jwt.generateToken(in.email().trim().toLowerCase(), role), role);
	}

	@GetMapping("/api/me/home")
	public MeService.Home home() {
		return me.home(patient());
	}

	@GetMapping("/api/me/profile")
	public MeService.Profile profile() {
		return me.profile(patient());
	}

	@PutMapping("/api/me/profile")
	public MeService.Profile changeProfile(@RequestBody @Valid MeService.ProfileChange in) throws Exception {
		return me.changeProfile(patient(), in);
	}

	@GetMapping("/api/me/medicines")
	public MeService.Medicines medicines() {
		return me.medicines(patient());
	}

	@PutMapping("/api/me/medicines/{itemId}/times")
	public MeService.Medicines times(@PathVariable UUID itemId, @RequestBody @Valid MeService.Times in) {
		return me.setTimes(patient(), itemId, in.times());
	}

	@PostMapping("/api/me/medicines/{itemId}/doses")
	public MeService.Medicines dose(@PathVariable UUID itemId, @RequestBody @Valid MeService.Taken in) {
		return me.markDose(patient(), itemId, in);
	}

	@GetMapping("/api/me/family")
	public MeService.Family family() {
		return me.family(patient());
	}

	@PostMapping("/api/me/family")
	@ResponseStatus(HttpStatus.CREATED)
	public MeService.Family ask(@RequestBody @Valid MeService.NewLink in) {
		return me.ask(patient(), in);
	}

	@PostMapping("/api/me/family/{id}/yes")
	public MeService.Family yes(@PathVariable UUID id) {
		return me.answer(patient(), id, true);
	}

	@PostMapping("/api/me/family/{id}/no")
	public MeService.Family no(@PathVariable UUID id) {
		return me.answer(patient(), id, false);
	}

	@org.springframework.web.bind.annotation.PutMapping("/api/me/family/{id}/access")
	public MeService.Family access(@PathVariable UUID id, @RequestBody MeService.Access in) {
		return me.setAccess(patient(), id, in);
	}

	@DeleteMapping("/api/me/family/{id}")
	public MeService.Family end(@PathVariable UUID id) {
		return me.end(patient(), id);
	}

	@GetMapping("/api/me/family/{memberId}/stay")
	public MeService.Stay stay(@PathVariable UUID memberId) {
		UUID mine = patient();
		AuditFilter.markPatient(memberId);
		return me.stay(mine, memberId);
	}

	@GetMapping("/api/me/family/{memberId}/ambulance")
	public ResponseEntity<AmbulanceViews.PatientTrip> ambulance(@PathVariable UUID memberId) {
		UUID mine = patient();
		AuditFilter.markPatient(memberId);
		AmbulanceViews.PatientTrip t = me.ambulanceFor(mine, memberId);
		return t == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(t);
	}

	@GetMapping("/api/me/consents")
	public List<MeService.ConsentForm> consents() {
		return me.myConsents(patient());
	}

	@GetMapping("/api/me/consents/{surgeryId}")
	public MeService.ConsentForm consent(@PathVariable UUID surgeryId) {
		return me.myConsent(patient(), surgeryId);
	}

	@PostMapping("/api/me/consents/{surgeryId}/sign")
	public MeService.ConsentForm sign(@PathVariable UUID surgeryId, @RequestBody MeService.Sign in) {
		return me.sign(patient(), surgeryId, in);
	}

	@PostMapping("/api/me/consents/{surgeryId}/questions")
	public MeService.ConsentForm question(@PathVariable UUID surgeryId, @RequestBody @Valid MeService.Question in) {
		return me.ask(patient(), surgeryId, in.text());
	}

	// ---- Staff
	// ---------------------------------------------------------------------------

	@GetMapping("/api/surgeries/{id}/consent-form")
	public MeService.ConsentForm staffForm(@PathVariable UUID id) {
		require(Role.DOCTOR, Role.NURSE);
		return me.staffForm(id);
	}

	@PutMapping("/api/surgeries/{id}/consent-form")
	public MeService.ConsentForm explain(@PathVariable UUID id, @RequestBody @Valid MeService.Explain in) {
		return me.explain(id, in, require(Role.DOCTOR).getId());
	}

	@PostMapping("/api/surgeries/{id}/consent-questions/{questionId}/answer")
	public MeService.ConsentForm answer(@PathVariable UUID id, @PathVariable UUID questionId,
			@RequestBody @Valid MeService.Answer in) {
		return me.answer(id, questionId, in.text(), require(Role.DOCTOR).getId());
	}

	@PostMapping("/api/surgeries/{id}/consent-form/with-me")
	public MeService.ConsentForm withMe(@PathVariable UUID id) {
		return me.nurseWith(id, require(Role.NURSE).getId());
	}

	@PostMapping("/api/admin/family-links")
	@ResponseStatus(HttpStatus.CREATED)
	public MeService.Link deskLink(@RequestBody @Valid MeService.DeskLink in) {
		return me.deskLink(in, require(Role.ADMIN).getId());
	}

	private UUID patient() {
		UUID id = require(Role.PATIENT).getId();
		AuditFilter.markPatient(id);
		return id;
	}

	private SignedInUser require(Role... roles) {
		SignedInUser u = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(u.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return u;
	}

}
