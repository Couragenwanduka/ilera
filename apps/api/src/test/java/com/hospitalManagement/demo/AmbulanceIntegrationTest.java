package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffService;
import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Emergency jobs from the call to the door, the crew phone, and the patient's request.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AmbulanceIntegrationTest {

	private static final String PASSWORD = "test-pass-1234";

	@Autowired
	MockMvc mvc;

	@Autowired
	PatientService patientService;

	@Autowired
	DoctorService doctorService;

	@Autowired
	StaffService staffService;

	@Autowired
	AdminService adminService;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	JwtUtil jwt;

	@Autowired
	ObjectMapper json;

	String run;

	Patient ada;

	String patientToken;

	String doctorToken;

	String nurseToken;

	String adminToken;

	String crewToken;

	String otherCrewToken;

	UUID van;

	UUID spareVan;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		doctorToken = doctor("A");
		nurseToken = staff(Role.NURSE);
		adminToken = admin();
		crewToken = staff(Role.CREW, "A");
		otherCrewToken = staff(Role.CREW, "B");
		// Each test gets its own vans, so tests never wait on each other's jobs.
		van = jdbc.queryForObject("INSERT INTO ambulance (call_sign, position) VALUES (?, 90) RETURNING id", UUID.class,
				"T1-" + run);
		spareVan = jdbc.queryForObject("INSERT INTO ambulance (call_sign, position) VALUES (?, 91) RETURNING id",
				UUID.class, "T2-" + run);
		jdbc.update(
				"INSERT INTO ambulance_crew (staff_id, ambulance_id) SELECT id, ? FROM staff WHERE staff_number = ?",
				van, "CA-" + run);
		jdbc.update(
				"INSERT INTO ambulance_crew (staff_id, ambulance_id) SELECT id, ? FROM staff WHERE staff_number = ?",
				spareVan, "CB-" + run);

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Amb" + run);
		p.setEmail("ada-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		ada = patientService.createPatient(p);
		patientToken = "Bearer " + jwt.generateToken("ada-" + run + "@test.ilera.ng", Role.PATIENT.authority());
	}

	private String doctor(String tag) {
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Doc");
		d.setLastName(tag + run);
		d.setEmail("doc" + tag + "-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000010");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("LIC-" + tag + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		doctorService.createDoctor(d);
		return "Bearer " + jwt.generateToken(d.getEmail(), Role.DOCTOR.authority());
	}

	private String staff(Role role) {
		return staff(role, "");
	}

	private String staff(Role role, String tag) {
		String email = role.name().toLowerCase() + tag + "-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff(role.name().charAt(0) + tag + "-" + run, "Test", role.name(),
				role, "Unit", email, "08000000011", PASSWORD));
		return "Bearer " + jwt.generateToken(email, role.authority());
	}

	private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
		req.header("Authorization", token);
		if (body != null) {
			req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	private String admin() {
		AdminDTO a = new AdminDTO();
		a.setFirstName("Bed");
		a.setLastName("Manager" + run);
		a.setEmail("admin-" + run + "@test.ilera.ng");
		a.setPhoneNumber("08000000020");
		a.setPassword(PASSWORD);
		adminService.createAdmin(a);
		return "Bearer " + jwt.generateToken(a.getEmail(), Role.ADMIN.authority());
	}

	private Map<String, Object> call(String priority) {
		return Map.of("priority", priority, "complaint", "Chest pain", "patientDescription", "Man, about 70",
				"callerName", "Daughter", "callerPhone", "08000000099", "locationText",
				"Blue gate, opposite the filling station");
	}

	private String state(JsonNode job) {
		return job.get("status").asString();
	}

	private String vanState(UUID id) {
		return jdbc.queryForObject("SELECT state FROM ambulance WHERE id = ?", String.class, id);
	}

	@Test
	void aCallGoesFromTheControlRoomToTheDoor() throws Exception {
		call(post("/api/ambulance/jobs"), doctorToken, call("RED"), 403);
		JsonNode job = call(post("/api/ambulance/jobs"), nurseToken, call("RED"), 201);
		String id = job.get("id").asString();
		assertThat(job.get("reference").asString()).startsWith("JOB-");

		// No map keys in tests: the route says what is missing, and nobody outside the
		// job's people can ask for it.
		JsonNode route = call(get("/api/ambulance/jobs/" + id + "/route"), nurseToken, null, 200);
		assertThat(route.get("km").isNull()).isTrue();
		assertThat(route.get("problem").asString()).isNotBlank();
		call(get("/api/ambulance/jobs/" + id + "/route"), patientToken, null, 403);
		call(get("/api/ambulance/map-config"), patientToken, null, 403);
		assertThat(state(job)).isEqualTo("NEW");

		// The crew has nothing until a van is sent.
		assertThat(call(get("/api/crew/me"), crewToken, null, 200).get("job").isNull()).isTrue();
		call(post("/api/crew/job/on-scene"), crewToken, null, 409);

		job = call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 200);
		assertThat(state(job)).isEqualTo("DISPATCHED");
		assertThat(vanState(van)).isEqualTo("ON_JOB");

		// A van on a job cannot be sent to another one.
		String second = call(post("/api/ambulance/jobs"), nurseToken, call("AMBER"), 201).get("id").asString();
		call(post("/api/ambulance/jobs/" + second + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 409);

		// Only the crew of that van sees the job.
		call(get("/api/ambulance/jobs/" + id), otherCrewToken, null, 403);
		assertThat(call(get("/api/crew/me"), crewToken, null, 200).get("job").get("id").asString()).isEqualTo(id);

		call(post("/api/crew/job/leaving"), crewToken, null, 409);
		call(post("/api/crew/job/on-scene"), crewToken, null, 200);
		// Live video from the van rings the control-room nurse who took the job.
		JsonNode video = call(post("/api/crew/job/video"), crewToken, null, 200);
		assertThat(video.get("video").asBoolean()).isTrue();
		assertThat(video.get("status").asString()).isEqualTo("RINGING");
		call(post("/api/calls/" + video.get("id").asString() + "/answer"), nurseToken, null, 200);
		call(post("/api/calls/" + video.get("id").asString() + "/end"), crewToken, null, 200);
		call(post("/api/crew/job/video"), nurseToken, null, 403);
		call(post("/api/crew/job/actions"), crewToken, Map.of("text", "Oxygen given"), 200);
		call(post("/api/crew/job/vitals"), crewToken, Map.of("pulse", 102, "bpSys", 104), 400);
		call(post("/api/crew/job/vitals"), crewToken, Map.of("pulse", 102, "bpSys", 104, "bpDia", 68, "spo2", 96), 200);
		Map<String, Object> handover = Map.of("mechanism", "Collapsed at home", "injuries", "None seen", "signs",
				"Pulse 102, BP 104/68", "treatment", "Oxygen");
		call(post("/api/crew/job/handover"), crewToken, handover, 409);
		call(post("/api/crew/job/leaving"), crewToken, null, 200);
		job = call(post("/api/crew/job/handover"), crewToken, handover, 200);
		assertThat(state(job)).isEqualTo("AT_HOSPITAL");

		call(post("/api/ambulance/jobs/" + id + "/cancel"), nurseToken, Map.of("text", "No"), 409);
		call(post("/api/ambulance/jobs/" + id + "/accept"), crewToken, null, 403);
		job = call(post("/api/ambulance/jobs/" + id + "/accept"), doctorToken, null, 200);
		// The fee is worked out afterwards, never at the door.
		assertThat(call(get("/api/ambulance/jobs/" + id + "/fee"), nurseToken, null, 200).get("state").asString())
			.isEqualTo("PENDING");
		call(put("/api/ambulance/price"), nurseToken, Map.of("baseKobo", 1, "perKmKobo", 1), 403);
		assertThat(state(job)).isEqualTo("CLOSED");
		assertThat(vanState(van)).isEqualTo("CLEANING");
		assertThat(job.get("events")).hasSizeGreaterThanOrEqualTo(7);

		call(post("/api/ambulance/jobs/" + second + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 409);
		call(post("/api/crew/van/ready"), crewToken, null, 200);
		assertThat(vanState(van)).isEqualTo("AVAILABLE");
		call(post("/api/ambulance/jobs/" + second + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 200);
		call(post("/api/ambulance/jobs/" + second + "/cancel"), nurseToken, Map.of("text", "Caller says he is better"),
				200);
		assertThat(vanState(van)).isEqualTo("AVAILABLE");
	}

	@Test
	void anAppRequestWaitsForANurseAndIsNeverSentTwice() throws Exception {
		Map<String, Object> ask = Map.of("complaint", "Can't breathe", "forSomeoneElse", false, "locationText",
				"12 Test Road, by the church", "latitude", 6.45, "longitude", 7.51);
		JsonNode first = call(post("/api/ambulance/requests"), patientToken, ask, 201);
		JsonNode again = call(post("/api/ambulance/requests"), patientToken, ask, 201);
		assertThat(again.get("reference").asString()).isEqualTo(first.get("reference").asString());
		call(post("/api/ambulance/requests"), nurseToken, ask, 403);
		call(get("/api/ambulance/board"), patientToken, null, 403);

		String id = null;
		for (JsonNode j : call(get("/api/ambulance/board"), nurseToken, null, 200).get("live")) {
			if (j.get("reference").asString().equals(first.get("reference").asString())) {
				id = j.get("id").asString();
				assertThat(j.get("priority").isNull()).isTrue();
				assertThat(j.get("patientName").asString()).startsWith("Ada");
			}
		}
		assertThat(id).isNotNull();
		// It must be triaged before a van goes.
		call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", spareVan), 409);
		call(post("/api/ambulance/jobs/" + id + "/triage"), nurseToken, Map.of("priority", "RED"), 200);
		// A free van with nobody in it cannot go.
		UUID emptyVan = jdbc.queryForObject("INSERT INTO ambulance (call_sign, position) VALUES (?, 92) RETURNING id",
				UUID.class, "T3-" + run);
		JsonNode refused = call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken,
				Map.of("ambulanceId", emptyVan), 409);
		assertThat(refused.get("error").asString()).contains("no crew");
		call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", spareVan), 200);

		JsonNode mine = call(get("/api/ambulance/requests/mine"), patientToken, null, 200);
		assertThat(mine.get("status").asString()).isEqualTo("DISPATCHED");
		assertThat(mine.get("van").asString()).isEqualTo("T2-" + run);
		assertThat(mine.has("events")).isFalse();

		call(post("/api/ambulance/jobs/" + id + "/pass-on"), nurseToken, Map.of("text", "State ambulance is closer"),
				200);
		assertThat(call(get("/api/ambulance/requests/mine"), patientToken, null, 200).get("status").asString())
			.isEqualTo("PASSED_ON");
		assertThat(vanState(spareVan)).isEqualTo("AVAILABLE");
	}

	@Test
	void theAdminTakesAVanOffTheRoadButNotOffAJob() throws Exception {
		call(post("/api/ambulance/vans/" + van + "/state"), nurseToken, Map.of("state", "OFF_ROAD"), 403);
		call(post("/api/ambulance/vans/" + van + "/state"), adminToken, Map.of("state", "OFF_ROAD", "note", "Brakes"),
				200);
		String id = call(post("/api/ambulance/jobs"), nurseToken, call("GREEN"), 201).get("id").asString();
		call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 409);
		call(post("/api/ambulance/vans/" + van + "/state"), adminToken, Map.of("state", "AVAILABLE"), 200);
		call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 200);
		call(post("/api/ambulance/vans/" + van + "/state"), adminToken, Map.of("state", "OFF_ROAD"), 409);
		call(post("/api/ambulance/jobs/" + id + "/cancel"), nurseToken, Map.of("text", "Test over"), 200);
	}

	private UUID crewId(String tag) {
		return jdbc.queryForObject("SELECT id FROM staff WHERE staff_number = ?", UUID.class, "C" + tag + "-" + run);
	}

	@Test
	void theAdminMovesCrewBetweenVansButNotDuringAJob() throws Exception {
		UUID a = crewId("A");
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/crew/" + a),
				nurseToken, Map.of("ambulanceId", spareVan), 403);
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/crew/" + a),
				adminToken, Map.of("ambulanceId", spareVan), 200);
		assertThat(jdbc.queryForObject("SELECT ambulance_id FROM ambulance_crew WHERE staff_id = ?", UUID.class, a))
			.isEqualTo(spareVan);

		// While the van is out, nobody moves on or off it.
		String job = call(post("/api/ambulance/jobs"), nurseToken, call("RED"), 201).get("id").asString();
		call(post("/api/ambulance/jobs/" + job + "/dispatch"), nurseToken, Map.of("ambulanceId", spareVan), 200);
		java.util.HashMap<String, Object> off = new java.util.HashMap<>();
		off.put("ambulanceId", null);
		assertThat(call(
				org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/crew/" + a),
				adminToken, off, 409)
			.get("error")
			.asString()).contains("on a job");
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
			.put("/api/ambulance/crew/" + crewId("B")), adminToken, Map.of("ambulanceId", van), 409);
		call(post("/api/ambulance/jobs/" + job + "/cancel"), nurseToken, Map.of("text", "Test over"), 200);
	}

	@Test
	void theRotaRefusesADayShiftStraightAfterANight() throws Exception {
		UUID a = crewId("A");
		LocalDate tomorrow = LocalDate.now(java.time.ZoneId.of("Africa/Lagos")).plusDays(1);
		var put = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/rota");
		call(put, crewToken, Map.of("staffId", a, "date", tomorrow.toString(), "shift", "DAY"), 403);
		JsonNode rota = call(
				org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/rota"),
				adminToken, Map.of("staffId", a, "date", tomorrow.toString(), "shift", "NIGHT"), 200);
		boolean found = false;
		for (JsonNode r : rota.get("crew")) {
			if (r.get("staffId").asString().equals(a.toString())) {
				found = "NIGHT".equals(r.get("shifts").get(tomorrow.toString()).asString());
			}
		}
		assertThat(found).isTrue();
		assertThat(call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/rota"),
				adminToken, Map.of("staffId", a, "date", tomorrow.plusDays(1).toString(), "shift", "DAY"), 409)
			.get("error")
			.asString()).contains("night before");
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/rota"), adminToken,
				Map.of("staffId", a, "date", tomorrow.minusDays(2).toString(), "shift", "DAY"), 400);
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/ambulance/rota"), adminToken,
				Map.of("staffId", a, "date", tomorrow.toString(), "shift", "OFF"), 200);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM crew_shift WHERE staff_id = ?", Integer.class, a))
			.isZero();
		call(get("/api/ambulance/rota"), crewToken, null, 200);
	}

	@Test
	void aPlannedTripIsBookedFromTheAppAndConfirmedByTheDesk() throws Exception {
		java.time.OffsetDateTime at = java.time.OffsetDateTime.now().plusDays(1).withNano(0);
		Map<String, Object> trip = Map.of("patientId", ada.getId(), "kind", "HOME", "pickupAt", at.toString(),
				"fromPlace", "Ward 2", "toPlace", "4 Test Road", "andBack", false, "needs", "Wheelchair");
		Map<String, Object> soon = new java.util.HashMap<>(trip);
		soon.put("pickupAt", java.time.OffsetDateTime.now().plusMinutes(30).toString());
		call(post("/api/ambulance/trips"), patientToken, soon, 400);
		call(post("/api/ambulance/trips"), crewToken, trip, 403);
		JsonNode booked = call(post("/api/ambulance/trips"), patientToken, trip, 201);
		String id = booked.get("id").asString();
		assertThat(booked.get("reference").asString()).startsWith("TRIP-");
		assertThat(booked.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(
				call(get("/api/ambulance/trips/for/" + ada.getId()), patientToken, null, 200).findValuesAsString("id"))
			.contains(id);
		// Nothing is charged for a planned trip yet.
		assertThat(jdbc.queryForObject("SELECT count(*) FROM charge WHERE patient_id = ?", Integer.class, ada.getId()))
			.isZero();

		call(post("/api/ambulance/trips/" + id + "/confirm"), nurseToken, Map.of("ambulanceId", van), 403);
		JsonNode confirmed = call(post("/api/ambulance/trips/" + id + "/confirm"), adminToken,
				Map.of("ambulanceId", van), 200);
		assertThat(confirmed.get("van").asString()).isEqualTo("T1-" + run);
		// A second trip an hour later can't take the same van.
		Map<String, Object> later = new java.util.HashMap<>(trip);
		later.put("pickupAt", at.plusHours(1).toString());
		String second = call(post("/api/ambulance/trips"), patientToken, later, 201).get("id").asString();
		assertThat(
				call(post("/api/ambulance/trips/" + second + "/confirm"), adminToken, Map.of("ambulanceId", van), 409)
					.get("error")
					.asString())
			.contains("within 2 hours");
		// The desk gives a reason to cancel; the patient need not.
		call(post("/api/ambulance/trips/" + second + "/cancel"), adminToken, Map.of("reason", " "), 400);
		call(post("/api/ambulance/trips/" + second + "/cancel"), patientToken, null, 200);
		assertThat(call(post("/api/ambulance/trips/" + id + "/done"), adminToken, null, 200).get("status").asString())
			.isEqualTo("DONE");
		call(post("/api/ambulance/trips/" + id + "/cancel"), patientToken, null, 409);
	}

}
