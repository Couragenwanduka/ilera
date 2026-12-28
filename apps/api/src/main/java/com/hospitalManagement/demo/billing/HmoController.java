package com.hospitalManagement.demo.billing;

import java.nio.charset.StandardCharsets;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/**
 * HMO and NHIA schemes: the admin's cover rules, the desk's membership, finance's claims.
 */
@RestController
@RequestMapping("/api/billing")
public class HmoController {

	private final HmoService service;

	private final BillingService billing;

	private final CurrentUserService currentUser;

	public HmoController(HmoService service, BillingService billing, CurrentUserService currentUser) {
		this.service = service;
		this.billing = billing;
		this.currentUser = currentUser;
	}

	/** The desk needs the list to pick a patient's scheme. */
	@GetMapping("/hmos")
	public List<HmoService.Hmo> list() {
		require(Role.ADMIN, Role.NURSE, Role.PHARMACIST);
		return service.list();
	}

	@PostMapping("/hmos")
	public HmoService.Hmo add(@RequestBody @Valid HmoService.SaveHmo in) {
		require(Role.ADMIN);
		return service.save(null, in);
	}

	@PutMapping("/hmos/{id}")
	public HmoService.Hmo save(@PathVariable UUID id, @RequestBody @Valid HmoService.SaveHmo in) {
		require(Role.ADMIN);
		return service.save(id, in);
	}

	@PutMapping("/patients/{id}/scheme")
	public BillingViews.Bill setScheme(@PathVariable UUID id, @RequestBody @Valid HmoService.SetScheme in) {
		SignedInUser me = require(Role.ADMIN, Role.NURSE, Role.PHARMACIST);
		AuditFilter.markPatient(id);
		service.setScheme(id, in, me.getId());
		return billing.bill(id);
	}

	@DeleteMapping("/patients/{id}/scheme")
	public BillingViews.Bill clearScheme(@PathVariable UUID id) {
		require(Role.ADMIN, Role.NURSE, Role.PHARMACIST);
		AuditFilter.markPatient(id);
		service.clearScheme(id);
		return billing.bill(id);
	}

	@GetMapping("/hmos/{id}/claims")
	public HmoService.Claims claims(@PathVariable UUID id, @RequestParam String month) {
		require(Role.ADMIN);
		return service.claims(id, month(month));
	}

	@GetMapping("/hmos/{id}/claims.csv")
	public ResponseEntity<byte[]> claimsCsv(@PathVariable UUID id, @RequestParam String month) {
		require(Role.ADMIN);
		HmoService.Claims c = service.claims(id, month(month));
		String file = "claims-" + c.hmo().replaceAll("[^A-Za-z0-9]+", "-") + "-" + c.month() + ".csv";
		return ResponseEntity.ok()
			.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file + "\"")
			.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
			.body(service.claimsCsv(c).getBytes(StandardCharsets.UTF_8));
	}

	private static YearMonth month(String m) {
		try {
			return YearMonth.parse(m);
		}
		catch (DateTimeParseException e) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Give the month as YYYY-MM.");
		}
	}

	private SignedInUser require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!List.of(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
