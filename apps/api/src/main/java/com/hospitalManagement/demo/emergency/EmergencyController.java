package com.hospitalManagement.demo.emergency;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;
import com.hospitalManagement.demo.visits.VisitViews;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** The emergency department, paging, alert settings and partners. */
@RestController
public class EmergencyController {

	public record ColourChange(@NotNull ErService.Colour colour) {
	}

	public record BayChange(String bay) {
	}

	public record Text(@NotBlank @Size(max = 280) String text) {
	}

	public record Link(@NotNull UUID patientId) {
	}

	public record Close(@NotNull ErService.Outcome outcome, @Size(max = 500) String note) {
	}

	private final ErService er;

	private final PagingService paging;

	private final PartnerService partners;

	private final CurrentUserService currentUser;

	public EmergencyController(ErService er, PagingService paging, PartnerService partners,
			CurrentUserService currentUser) {
		this.er = er;
		this.paging = paging;
		this.partners = partners;
		this.currentUser = currentUser;
	}

	// ---- The department
	// ------------------------------------------------------------------

	@GetMapping("/api/er/board")
	public ErService.Board board() {
		require(Role.NURSE, Role.DOCTOR);
		return er.board();
	}

	@PostMapping("/api/er/cases")
	@ResponseStatus(HttpStatus.CREATED)
	public ErService.CaseView start(@RequestBody @Valid ErService.NewCase in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(in.patientId());
		return er.start(in, by);
	}

	@GetMapping("/api/er/cases/{id}")
	public ErService.CaseView view(@PathVariable UUID id) {
		require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.view(id);
	}

	@PostMapping("/api/er/cases/{id}/colour")
	public ErService.CaseView colour(@PathVariable UUID id, @RequestBody @Valid ColourChange in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.colour(id, in.colour(), by);
	}

	@PostMapping("/api/er/cases/{id}/bay")
	public ErService.CaseView bay(@PathVariable UUID id, @RequestBody BayChange in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.moveTo(id, in.bay(), by);
	}

	@PostMapping("/api/er/cases/{id}/notes")
	public ErService.CaseView note(@PathVariable UUID id, @RequestBody @Valid Text in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.note(id, in.text(), by);
	}

	@PostMapping("/api/er/cases/{id}/vitals")
	public ErService.CaseView vitals(@PathVariable UUID id, @RequestBody @Valid VisitViews.NewReading in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.recordReading(id, in, by);
	}

	@PostMapping("/api/er/cases/{id}/seen")
	public ErService.CaseView seen(@PathVariable UUID id) {
		UUID doctor = require(Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.seen(id, doctor);
	}

	/**
	 * Links the real record. The admin may do this too, so nothing clinical comes back.
	 */
	@PostMapping("/api/er/cases/{id}/link")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void link(@PathVariable UUID id, @RequestBody @Valid Link in) {
		UUID by = require(Role.NURSE, Role.DOCTOR, Role.ADMIN);
		AuditFilter.markPatient(in.patientId());
		er.link(id, in.patientId(), by);
	}

	@PostMapping("/api/er/cases/{id}/close")
	public ErService.CaseView close(@PathVariable UUID id, @RequestBody @Valid Close in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		AuditFilter.markPatient(er.patientOf(id));
		return er.close(id, in.outcome(), in.note(), by);
	}

	@PostMapping("/api/er/notices/{id}/seen")
	public PartnerService.Notice noticeSeen(@PathVariable UUID id) {
		return partners.seen(id, require(Role.NURSE, Role.DOCTOR));
	}

	// ---- Paging
	// --------------------------------------------------------------------------

	@PostMapping("/api/pages")
	@ResponseStatus(HttpStatus.CREATED)
	public PagingService.PageView page(@RequestBody @Valid PagingService.NewPage in) {
		UUID by = require(Role.NURSE, Role.DOCTOR);
		if (in.caseId() != null) {
			AuditFilter.markPatient(er.patientOf(in.caseId()));
		}
		return paging.page(in, by);
	}

	@GetMapping("/api/pages/mine")
	public List<PagingService.PageView> mine() {
		return paging.mine(require(Role.DOCTOR));
	}

	@GetMapping("/api/pages/{id}")
	public PagingService.PageView one(@PathVariable UUID id) {
		require(Role.NURSE, Role.DOCTOR);
		return paging.view(id);
	}

	@PostMapping("/api/pages/{id}/reply")
	public PagingService.PageView reply(@PathVariable UUID id, @RequestBody @Valid PagingService.Reply in) {
		return paging.reply(id, in, require(Role.DOCTOR));
	}

	@GetMapping("/api/admin/emergency-settings")
	public PagingService.Settings settings() {
		require(Role.ADMIN);
		return paging.settings();
	}

	@PutMapping("/api/admin/emergency-settings")
	public PagingService.Settings saveSettings(@RequestBody @Valid PagingService.NewSettings in) {
		return paging.save(in, require(Role.ADMIN));
	}

	// ---- Partners
	// ------------------------------------------------------------------------

	@GetMapping("/api/admin/partners")
	public PartnerService.Overview partners() {
		require(Role.ADMIN);
		return partners.overview();
	}

	@PostMapping("/api/admin/partners")
	@ResponseStatus(HttpStatus.CREATED)
	public PartnerService.Partner addPartner(@RequestBody @Valid PartnerService.NewPartner in) {
		return partners.add(in, require(Role.ADMIN));
	}

	@PostMapping("/api/admin/partners/{id}/new-code")
	public PartnerService.Partner newCode(@PathVariable UUID id) {
		require(Role.ADMIN);
		return partners.newCode(id);
	}

	@PostMapping("/api/admin/partners/{id}/off")
	public PartnerService.Partner off(@PathVariable UUID id) {
		require(Role.ADMIN);
		return partners.setActive(id, false);
	}

	@PostMapping("/api/admin/partners/{id}/on")
	public PartnerService.Partner on(@PathVariable UUID id) {
		require(Role.ADMIN);
		return partners.setActive(id, true);
	}

	/** Public: the partner's own link, no sign-in. */
	@GetMapping("/api/partner-link/{code}")
	public PartnerService.LinkCheck checkLink(@PathVariable String code) {
		return partners.check(code);
	}

	@PostMapping("/api/partner-link/{code}/notices")
	@ResponseStatus(HttpStatus.CREATED)
	public void notify(@PathVariable String code, @RequestBody @Valid PartnerService.NewNotice in) {
		partners.notify(code, in);
	}

	private UUID require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me.getId();
	}

}
