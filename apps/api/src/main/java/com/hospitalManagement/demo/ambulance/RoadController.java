package com.hospitalManagement.demo.ambulance;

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

import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.validation.Valid;

/** Scene risk, where a van can go, and looking back at a job. */
@RestController
public class RoadController {

	private final RoadService road;

	private final CurrentUserService currentUser;

	public RoadController(RoadService road, CurrentUserService currentUser) {
		this.road = road;
		this.currentUser = currentUser;
	}

	@GetMapping("/api/crew/job/scene")
	public RoadService.Scene crewScene() {
		return road.crewScene(require(Role.CREW));
	}

	@PostMapping("/api/crew/job/hold")
	public RoadService.Scene hold(@RequestBody @Valid RoadService.Hold in) {
		return road.hold(require(Role.CREW), in.reason());
	}

	@PostMapping("/api/crew/job/clear")
	public RoadService.Scene clear() {
		return road.clear(require(Role.CREW));
	}

	/** No confirm step: a crew under threat needs this to work first time. */
	@PostMapping("/api/crew/job/sos")
	public RoadService.Scene sos() {
		return road.sos(require(Role.CREW));
	}

	@GetMapping("/api/ambulance/alerts")
	public List<RoadService.Scene> alerts() {
		require(Role.NURSE, Role.DOCTOR, Role.ADMIN);
		return road.alerts();
	}

	@GetMapping("/api/ambulance/jobs/{id}/scene")
	public RoadService.Scene scene(@PathVariable UUID id) {
		require(Role.NURSE, Role.DOCTOR);
		return road.scene(id);
	}

	@PostMapping("/api/ambulance/jobs/{id}/sos-seen")
	public RoadService.Scene sosSeen(@PathVariable UUID id) {
		return road.sosSeen(id, require(Role.NURSE));
	}

	@GetMapping("/api/ambulance/destinations")
	public RoadService.Destinations destinations() {
		require(Role.NURSE, Role.DOCTOR, Role.CREW);
		return road.destinations();
	}

	@PostMapping("/api/ambulance/jobs/{id}/onset")
	public RoadService.LookBack onset(@PathVariable UUID id, @RequestBody @Valid RoadService.Onset in) {
		return road.onset(id, in.at(), require(Role.NURSE, Role.DOCTOR));
	}

	@GetMapping("/api/ambulance/jobs/{id}/look-back")
	public RoadService.LookBack lookBack(@PathVariable UUID id) {
		require(Role.NURSE, Role.DOCTOR, Role.ADMIN);
		return road.lookBack(id);
	}

	@PostMapping("/api/ambulance/jobs/{id}/lessons")
	@ResponseStatus(HttpStatus.CREATED)
	public RoadService.LookBack addLesson(@PathVariable UUID id, @RequestBody @Valid RoadService.NewLesson in) {
		return road.addLesson(id, in, require(Role.NURSE, Role.DOCTOR));
	}

	@PostMapping("/api/ambulance/lessons/{id}/done")
	public RoadService.LookBack lessonDone(@PathVariable UUID id) {
		return road.lessonDone(id, require(Role.NURSE, Role.DOCTOR, Role.ADMIN));
	}

	@GetMapping("/api/admin/hospitals")
	public List<RoadService.Hospital> hospitals() {
		require(Role.ADMIN);
		return road.hospitals(false);
	}

	@PostMapping("/api/admin/hospitals")
	@ResponseStatus(HttpStatus.CREATED)
	public RoadService.Hospital addHospital(@RequestBody @Valid RoadService.NewHospital in) {
		require(Role.ADMIN);
		return road.addHospital(in);
	}

	@PutMapping("/api/admin/hospitals/{id}")
	public RoadService.Hospital changeHospital(@PathVariable UUID id, @RequestBody @Valid RoadService.NewHospital in) {
		require(Role.ADMIN);
		return road.changeHospital(id, in);
	}

	private UUID require(Role... roles) {
		SignedInUser me = currentUser.signedIn();
		if (!Arrays.asList(roles).contains(me.getRole())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your role cannot do this.");
		}
		return me.getId();
	}

}
