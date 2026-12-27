package com.hospitalManagement.demo.billing;

import java.util.Arrays;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Bills, desk payments, Paystack payments and receipts. A patient sees and pays only their
 * own bill; the desk (admin, nurse, pharmacist) takes payments for anyone.
 */
@RestController
@RequestMapping("/api/billing")
public class BillingController {

	private static final Role[] DESK = { Role.ADMIN, Role.NURSE, Role.PHARMACIST };

	private final BillingService service;

	private final CurrentUserService currentUser;

	private final PaystackSignature signature;

	private final ObjectMapper json;

	public BillingController(BillingService service, CurrentUserService currentUser, PaystackSignature signature,
			ObjectMapper json) {
		this.service = service;
		this.currentUser = currentUser;
		this.signature = signature;
		this.json = json;
	}

	@GetMapping("/prices")
	public BillingViews.Prices prices() {
		return service.prices();
	}

	@GetMapping("/patients/{id}")
	public BillingViews.Bill bill(@PathVariable UUID id) {
		ownOrDesk(id);
		return service.bill(id);
	}

	@PostMapping("/patients/{id}/desk-payments")
	public BillingViews.Receipt payAtDesk(@PathVariable UUID id, @RequestBody @Valid BillingViews.DeskPayment in) {
		UUID by = require(DESK).getId();
		AuditFilter.markPatient(id);
		return service.payAtDesk(id, in, by);
	}

	@PostMapping("/patients/{id}/online-payments")
	public BillingViews.Started payOnline(@PathVariable UUID id, @RequestBody @Valid BillingViews.PickCharges in) {
		SignedInUser me = require(Role.PATIENT);
		if (!currentUser.actsFor(me.getId(), id)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only pay your own bill, or family's.");
		}
		AuditFilter.markPatient(id);
		return service.startOnline(id, in.chargeIds(), me.getUsername());
	}

	/** The app asks after the patient comes back from Paystack. */
	@PostMapping("/payments/{reference}/check")
	public BillingViews.PaymentState check(@PathVariable String reference) {
		ownOrDesk(service.patientOfPayment(reference));
		return service.confirm(reference);
	}

	@GetMapping("/receipts/{number}")
	public BillingViews.Receipt receipt(@PathVariable String number) {
		ownOrDesk(service.patientOfReceipt(number));
		return service.receipt(number);
	}

	@GetMapping("/money")
	public BillingViews.Money money(@RequestParam(defaultValue = "today") String period) {
		require(Role.ADMIN);
		return service.money(period);
	}

	/**
	 * Paystack calls this when a payment finishes. The signature proves it came from Paystack;
	 * even then we ask Paystack ourselves before marking anything paid.
	 */
	@PostMapping("/paystack/webhook")
	public ResponseEntity<Void> webhook(@RequestBody String body,
			@RequestHeader(name = "x-paystack-signature", required = false) String sig) {
		if (!signature.valid(body, sig)) {
			return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
		}
		JsonNode event = json.readTree(body);
		String reference = event.path("data").path("reference").asString("");
		if ("charge.success".equals(event.path("event").asString("")) && !reference.isBlank()) {
			try {
				service.confirm(reference);
			}
			catch (ResponseStatusException e) {
				// Not one of ours. Paystack only needs to hear that we got the message.
			}
		}
		return ResponseEntity.ok().build();
	}

	private void ownOrDesk(UUID patientId) {
		SignedInUser me = currentUser.signedIn();
		boolean allowed = me.getRole() == Role.PATIENT ? currentUser.actsFor(me.getId(), patientId)
				: Arrays.asList(DESK).contains(me.getRole());
		if (!allowed) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		AuditFilter.markPatient(patientId);
	}

	private SignedInUser require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
