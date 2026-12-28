package com.hospitalManagement.demo.ambulance;

import java.util.Arrays;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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

import jakarta.validation.Valid;

/**
 * The control room (nurses), the door (nurses and doctors), the fleet (admin), the crew
 * phone, and the patient's own request. No endpoint here asks for money.
 */
@RestController
@RequestMapping("/api")
public class AmbulanceController {

	private final AmbulanceService service;

	private final CurrentUserService currentUser;

	private final RouteService routes;

	private final VanVideo video;

	public AmbulanceController(AmbulanceService service, CurrentUserService currentUser, RouteService routes,
			VanVideo video) {
		this.video = video;
		this.routes = routes;
		this.service = service;
		this.currentUser = currentUser;
	}

	// ---- Control room and the door ----

	@GetMapping("/ambulance/board")
	public AmbulanceViews.Board board() {
		require(Role.NURSE, Role.DOCTOR, Role.ADMIN);
		return service.board();
	}

	@GetMapping("/ambulance/jobs/{id}")
	public AmbulanceViews.Job job(@PathVariable UUID id) {
		SignedInUser me = currentUser.signedIn();
		boolean allowed = switch (me.getRole()) {
			case NURSE, DOCTOR, ADMIN -> true;
			case CREW -> service.onCrew(me.getId(), id);
			default -> false;
		};
		if (!allowed) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		mark(service.patientOf(id));
		return service.job(id);
	}

	/** The road to where the van is going, and a directions link for the crew's phone. */
	@GetMapping("/ambulance/jobs/{id}/route")
	public RouteService.RouteView route(@PathVariable UUID id) {
		SignedInUser me = currentUser.signedIn();
		boolean allowed = switch (me.getRole()) {
			case NURSE, DOCTOR, ADMIN -> true;
			case CREW -> service.onCrew(me.getId(), id);
			default -> false;
		};
		if (!allowed) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		mark(service.patientOf(id));
		return routes.route(id);
	}

	/** The browser map key and the hospital's pin, for the map image. Staff only. */
	@GetMapping("/ambulance/map-config")
	public RouteService.MapConfig mapConfig() {
		require(Role.NURSE, Role.DOCTOR, Role.ADMIN, Role.CREW);
		return routes.config();
	}

	@PostMapping("/ambulance/jobs")
	@ResponseStatus(HttpStatus.CREATED)
	public AmbulanceViews.Job newCall(@RequestBody @Valid AmbulanceViews.NewCall in) {
		UUID nurse = require(Role.NURSE).getId();
		mark(in.patientId());
		return service.newCall(in, nurse);
	}

	@PostMapping("/ambulance/jobs/{id}/triage")
	public AmbulanceViews.Job triage(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Triage in) {
		UUID nurse = require(Role.NURSE).getId();
		mark(service.patientOf(id));
		return service.triage(id, in.priority(), nurse);
	}

	@PostMapping("/ambulance/jobs/{id}/dispatch")
	public AmbulanceViews.Job dispatch(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Dispatch in) {
		UUID nurse = require(Role.NURSE).getId();
		mark(service.patientOf(id));
		return service.dispatch(id, in.ambulanceId(), nurse);
	}

	@PostMapping("/ambulance/jobs/{id}/destination")
	public AmbulanceViews.Job destination(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Destination in) {
		UUID by = require(Role.NURSE, Role.DOCTOR).getId();
		mark(service.patientOf(id));
		return service.destination(id, in.destination(), by);
	}

	@PostMapping("/ambulance/jobs/{id}/notes")
	public AmbulanceViews.Job note(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Text in) {
		UUID by = require(Role.NURSE, Role.DOCTOR).getId();
		mark(service.patientOf(id));
		return service.note(id, in.text(), by);
	}

	@PostMapping("/ambulance/jobs/{id}/cancel")
	public AmbulanceViews.Job cancel(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Text in) {
		UUID nurse = require(Role.NURSE).getId();
		mark(service.patientOf(id));
		return service.stop(id, false, in.text(), nurse);
	}

	@PostMapping("/ambulance/jobs/{id}/pass-on")
	public AmbulanceViews.Job passOn(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.Text in) {
		UUID nurse = require(Role.NURSE).getId();
		mark(service.patientOf(id));
		return service.stop(id, true, in.text(), nurse);
	}

	@PostMapping("/ambulance/jobs/{id}/accept")
	public AmbulanceViews.Job accept(@PathVariable UUID id) {
		UUID by = require(Role.NURSE, Role.DOCTOR).getId();
		mark(service.patientOf(id));
		return service.accept(id, by);
	}

	// ---- Fleet ----

	@PostMapping("/ambulance/vans/{id}/state")
	public AmbulanceViews.Van vanState(@PathVariable UUID id, @RequestBody @Valid AmbulanceViews.VanState in) {
		require(Role.ADMIN);
		return service.setVanState(id, in.state(), in.note());
	}

	// ---- Crew phone ----

	@GetMapping("/crew/me")
	public AmbulanceViews.Crew crew() {
		return service.crew(require(Role.CREW).getId());
	}

	/** Video call from the van to the control-room nurse on this job. */
	@PostMapping("/crew/job/video")
	public com.hospitalManagement.demo.calls.CallViews.Call video() {
		return video.call(require(Role.CREW).getId());
	}

	@PostMapping("/crew/job/on-scene")
	public AmbulanceViews.Job onScene() {
		return service.advance(require(Role.CREW).getId(), AmbulanceJob.Status.ON_SCENE);
	}

	@PostMapping("/crew/job/leaving")
	public AmbulanceViews.Job leaving() {
		return service.advance(require(Role.CREW).getId(), AmbulanceJob.Status.TRANSPORTING);
	}

	@PostMapping("/crew/job/actions")
	public AmbulanceViews.Job action(@RequestBody @Valid AmbulanceViews.Text in) {
		return service.action(require(Role.CREW).getId(), in.text());
	}

	@PostMapping("/crew/job/vitals")
	public AmbulanceViews.Job vitals(@RequestBody @Valid AmbulanceViews.Vitals in) {
		return service.vitals(require(Role.CREW).getId(), in);
	}

	@PostMapping("/crew/job/handover")
	public AmbulanceViews.Job handover(@RequestBody @Valid AmbulanceViews.NewHandover in) {
		return service.handover(require(Role.CREW).getId(), in);
	}

	@PostMapping("/crew/van/ready")
	public AmbulanceViews.Van ready() {
		return service.vanReady(require(Role.CREW).getId());
	}

	// ---- Patient app ----

	@PostMapping("/ambulance/requests")
	@ResponseStatus(HttpStatus.CREATED)
	public AmbulanceViews.PatientTrip request(@RequestBody @Valid AmbulanceViews.NewRequest in) {
		UUID me = require(Role.PATIENT).getId();
		mark(me);
		return service.request(me, in);
	}

	@GetMapping("/ambulance/requests/mine")
	public ResponseEntity<AmbulanceViews.PatientTrip> mine() {
		UUID me = require(Role.PATIENT).getId();
		AmbulanceViews.PatientTrip t = service.mine(me);
		return t == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(t);
	}

	private static void mark(UUID patientId) {
		if (patientId != null) {
			AuditFilter.markPatient(patientId);
		}
	}

	private SignedInUser require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me;
	}

}
