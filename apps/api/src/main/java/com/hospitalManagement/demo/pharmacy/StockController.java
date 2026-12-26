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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;

import jakarta.validation.Valid;

/** Batches, expiry, write-offs, restock requests and the safety log. */
@RestController
public class StockController {

	private final BatchService batches;

	private final RestockService restock;

	private final SafetyService safety;

	private final CurrentUserService currentUser;

	public StockController(BatchService batches, RestockService restock, SafetyService safety,
			CurrentUserService currentUser) {
		this.batches = batches;
		this.restock = restock;
		this.safety = safety;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/pharmacy/expiry")
	public BatchService.Expiry expiry(@RequestParam(defaultValue = "90") int days) {
		only(Set.of(Role.PHARMACIST, Role.ADMIN));
		return batches.expiry(Math.max(1, Math.min(days, 365)));
	}

	@GetMapping("/api/pharmacy/batches")
	public List<BatchService.Batch> batches(@RequestParam UUID medicineId) {
		only(Set.of(Role.PHARMACIST, Role.ADMIN));
		return batches.forMedicine(medicineId);
	}

	/** A delivery that came without a request. */
	@PostMapping("/api/pharmacy/batches")
	@ResponseStatus(HttpStatus.CREATED)
	public BatchService.Batch receive(@RequestBody @Valid BatchService.NewBatch in) {
		return batches.receive(in, only(Set.of(Role.PHARMACIST)));
	}

	@PostMapping("/api/pharmacy/batches/{id}/write-off")
	public BatchService.Batch writeOff(@PathVariable UUID id, @RequestBody @Valid BatchService.NewWriteOff in) {
		return batches.writeOff(id, in, only(Set.of(Role.PHARMACIST)));
	}

	/** Names patients, so the pharmacy and doctors only. */
	@GetMapping("/api/pharmacy/safety")
	public SafetyService.Safety safety() {
		only(Set.of(Role.PHARMACIST, Role.DOCTOR));
		return safety.today();
	}

	@GetMapping("/api/restock")
	public RestockService.Board board() {
		return restock.board();
	}

	@GetMapping("/api/restock/suggestions")
	public List<RestockService.Suggestion> suggestions() {
		return restock.suggestions();
	}

	@PostMapping("/api/restock")
	@ResponseStatus(HttpStatus.CREATED)
	public RestockService.Request ask(@RequestBody @Valid RestockService.NewRequest in) {
		return restock.ask(in, only(Set.of(Role.PHARMACIST)));
	}

	@PutMapping("/api/restock/{id}")
	public RestockService.Request change(@PathVariable UUID id, @RequestBody @Valid RestockService.NewRequest in) {
		return restock.change(id, in, only(Set.of(Role.PHARMACIST)));
	}

	@PostMapping("/api/restock/{id}/cancel")
	public RestockService.Request cancel(@PathVariable UUID id) {
		return restock.cancel(id, only(Set.of(Role.PHARMACIST)));
	}

	@PostMapping("/api/restock/{id}/approve")
	public RestockService.Request approve(@PathVariable UUID id, @RequestBody @Valid RestockService.Approval in) {
		return restock.approve(id, in, only(Set.of(Role.ADMIN)));
	}

	@PostMapping("/api/restock/{id}/send-back")
	public RestockService.Request sendBack(@PathVariable UUID id, @RequestBody @Valid RestockService.SendBack in) {
		return restock.sendBack(id, in, only(Set.of(Role.ADMIN)));
	}

	@PostMapping("/api/restock/{id}/receive")
	public RestockService.Request receive(@PathVariable UUID id, @RequestBody @Valid RestockService.Receipt in) {
		return restock.receive(id, in, only(Set.of(Role.PHARMACIST)));
	}

	private UUID only(Set<Role> roles) {
		var me = currentUser.signedIn();
		if (!roles.contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me.getId();
	}

}
