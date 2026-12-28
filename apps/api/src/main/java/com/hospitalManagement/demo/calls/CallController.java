package com.hospitalManagement.demo.calls;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.audit.AuditFilter;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

/** Staff calls, online visits, and the passes that let a browser into a call's media. */
@RestController
@RequestMapping("/api")
public class CallController {

	private final CallService service;

	private final CurrentUserService currentUser;

	public CallController(CallService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@PostMapping("/calls")
	@ResponseStatus(HttpStatus.CREATED)
	public CallViews.Call start(@RequestBody CallViews.Start s) {
		SignedInUser me = currentUser.signedIn();
		if (!CallService.staff(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return service.start(me.getId(), s);
	}

	@GetMapping("/calls/incoming")
	public List<CallViews.Call> incoming() {
		return service.incoming(me());
	}

	@GetMapping("/calls/{id}")
	public CallViews.Call get(@PathVariable UUID id) {
		return service.get(id, me());
	}

	@PostMapping("/calls/{id}/answer")
	public CallViews.Call answer(@PathVariable UUID id) {
		return service.answer(id, me());
	}

	@PostMapping("/calls/{id}/end")
	public CallViews.Call end(@PathVariable UUID id) {
		return service.end(id, me());
	}

	@PostMapping("/calls/{id}/pass")
	public CallPass.Issued pass(@PathVariable UUID id) {
		return service.pass(id, me());
	}

	@org.springframework.web.bind.annotation.PutMapping("/calls/{id}/about")
	public CallViews.Call setAbout(@PathVariable UUID id, @RequestBody CallViews.SetAbout in) {
		SignedInUser me = staffOnly();
		if (in.patientId() != null) {
			AuditFilter.markPatient(in.patientId());
		}
		return service.setAbout(id, me.getId(), in.patientId());
	}

	/** Asks another member of staff into a live staff call. */
	@PostMapping("/calls/{id}/invite")
	public CallViews.Call invite(@PathVariable UUID id, @RequestBody @jakarta.validation.Valid CallViews.Invite in) {
		return service.invite(id, staffOnly().getId(), in.userId());
	}

	@GetMapping("/calls/{id}/notes")
	public List<CallViews.Note> notes(@PathVariable UUID id) {
		return service.notes(id, staffOnly().getId());
	}

	@PostMapping("/calls/{id}/notes")
	public List<CallViews.Note> addNote(@PathVariable UUID id,
			@RequestBody @jakarta.validation.Valid CallViews.NewNote in) {
		return service.addNote(id, staffOnly().getId(), in);
	}

	/**
	 * Sharing shows the patient's record, so only those who may open records share it.
	 */
	@PostMapping("/calls/{id}/share")
	public CallViews.Shared share(@PathVariable UUID id, @RequestBody @jakarta.validation.Valid CallViews.NewShare in) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != Role.DOCTOR && me.getRole() != Role.NURSE) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Doctors and nurses share records in a call.");
		}
		CallViews.Shared s = service.share(id, me.getId(), in.part());
		AuditFilter.markPatient(s.patientId());
		return s;
	}

	@PostMapping("/calls/{id}/share/stop")
	public void stopSharing(@PathVariable UUID id) {
		service.stopSharing(id, staffOnly().getId());
	}

	@GetMapping("/calls/{id}/shared")
	public CallViews.Shared shared(@PathVariable UUID id) {
		CallViews.Shared s = service.shared(id, staffOnly().getId());
		if (s != null) {
			AuditFilter.markPatient(s.patientId());
		}
		return s;
	}

	@GetMapping("/online-visits/today")
	public List<CallViews.OnlineVisit> today() {
		return service.today(require(Role.DOCTOR).getId());
	}

	@PostMapping("/online-visits/{appointmentId}/let-in")
	public CallViews.Call letIn(@PathVariable UUID appointmentId, @RequestBody CallViews.LetIn l) {
		return service.letIn(appointmentId, require(Role.DOCTOR).getId(), l.video());
	}

	@PostMapping("/online-visits/{appointmentId}/waiting")
	public CallViews.Waiting waiting(@PathVariable UUID appointmentId) {
		SignedInUser me = require(Role.PATIENT);
		AuditFilter.markPatient(me.getId());
		return service.waiting(appointmentId, me.getId());
	}

	private SignedInUser staffOnly() {
		SignedInUser me = currentUser.signedIn();
		if (!CallService.staff(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This is for staff.");
		}
		return me;
	}

	private UUID me() {
		return currentUser.signedIn().getId();
	}

	private SignedInUser require(Role role) {
		SignedInUser me = currentUser.signedIn();
		if (me.getRole() != role) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
