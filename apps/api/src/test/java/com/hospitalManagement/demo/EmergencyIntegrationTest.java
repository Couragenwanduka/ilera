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
 * Emergencies: the department, paging and stepping up, partners, scene risk and the
 * look-back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EmergencyIntegrationTest {

	@Autowired
	com.hospitalManagement.demo.emergency.PagingService paging;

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

	private UUID doctorId(String tag) {
		return jdbc.queryForObject("SELECT id FROM doctor WHERE last_name = ?", UUID.class, tag + run);
	}

	/**
	 * Both test doctors on duty all day, so stepping up has someone to go to whatever the
	 * hour.
	 */
	private void allDay(String... tags) {
		for (String t : tags) {
			jdbc.update("UPDATE doctor SET start_time = '00:00', end_time = '23:59:59' WHERE last_name = ?", t + run);
		}
	}

	private Map<String, Object> unknownMan() {
		return Map.of("description", "Unknown man, about 30", "complaint", "Road crash, bleeding from the left leg",
				"arrivedBy", "TAXI", "colour", "RED", "weaponWound", false);
	}

	/** Frees the resus bay if an earlier run left it taken. */
	private void freeResus() {
		jdbc.update("UPDATE er_case SET bay = NULL WHERE bay = 'RESUS' AND status = 'OPEN'");
	}

	@Test
	void anUnknownPersonIsTreatedThenLinkedAndClosed() throws Exception {
		freeResus();
		call(post("/api/er/cases"), patientToken, unknownMan(), 403);
		call(post("/api/er/cases"), nurseToken, Map.of("complaint", "x", "arrivedBy", "TAXI", "colour", "RED"), 400);
		Map<String, Object> in = new java.util.HashMap<>(unknownMan());
		in.put("bay", "RESUS");
		JsonNode c = call(post("/api/er/cases"), nurseToken, in, 201);
		String id = c.get("id").asString();
		assertThat(c.get("reference").asString()).startsWith("ER-");
		assertThat(c.get("bay").asString()).isEqualTo("Resus");
		assertThat(c.get("events").get(0).get("text").asString()).contains("RED");
		// Resus is taken now.
		call(post("/api/er/cases"), nurseToken, in, 409);

		// Readings for someone with no record yet.
		JsonNode r = call(post("/api/er/cases/" + id + "/vitals"), nurseToken,
				Map.of("pulse", 128, "systolic", 90, "diastolic", 60, "spo2", 96, "respRate", 24, "onOxygen", false,
						"temperature", 36.8, "consciousness", "ALERT", "send", true),
				200);
		assertThat(r.get("readings")).hasSize(1);
		assertThat(r.get("readings").get(0).get("news2").get("score").isNull()).isFalse();
		Integer modelRows = jdbc.queryForObject(
				"SELECT count(*) FROM vital_signs WHERE er_case_id = ?::uuid AND visit_id IS NULL", Integer.class, id);
		assertThat(modelRows).isEqualTo(1);

		JsonNode board = call(get("/api/er/board"), doctorToken, null, 200);
		assertThat(board.findValues("reference").stream().map(JsonNode::asString))
			.contains(c.get("reference").asString());
		call(get("/api/er/board"), adminToken, null, 403);

		call(post("/api/er/cases/" + id + "/colour"), nurseToken, Map.of("colour", "AMBER"), 200);
		call(post("/api/er/cases/" + id + "/seen"), nurseToken, null, 403);
		JsonNode seen = call(post("/api/er/cases/" + id + "/seen"), doctorToken, null, 200);
		assertThat(seen.get("seenBy").asString()).startsWith("Dr");

		// The admin links the real record; the readings follow it. Nothing clinical comes
		// back.
		call(post("/api/er/cases/" + id + "/link"), adminToken, Map.of("patientId", ada.getId()), 204);
		call(post("/api/er/cases/" + id + "/link"), adminToken, Map.of("patientId", ada.getId()), 409);
		UUID linked = jdbc.queryForObject("SELECT patient_id FROM vital_signs WHERE er_case_id = ?::uuid", UUID.class,
				id);
		assertThat(linked).isEqualTo(ada.getId());
		call(get("/api/er/cases/" + id), adminToken, null, 403);

		JsonNode closed = call(post("/api/er/cases/" + id + "/close"), doctorToken, Map.of("outcome", "ADMITTED"), 200);
		assertThat(closed.get("status").asString()).isEqualTo("CLOSED");
		assertThat(closed.get("bay").isNull()).isTrue();
		call(post("/api/er/cases/" + id + "/notes"), nurseToken, Map.of("text", "late"), 409);
	}

	@Test
	void aPageStepsUpWhenNobodyAnswers() throws Exception {
		doctor("B");
		String doctorB = "Bearer " + jwt.generateToken("docB-" + run + "@test.ilera.ng", Role.DOCTOR.authority());
		allDay("A", "B");
		UUID a = doctorId("A");
		UUID b = doctorId("B");
		Map<String, Object> page = Map.of("doctorId", a, "place", "Resus bay", "summary",
				"Man, about 30, road crash. BP 90/60.");
		call(post("/api/pages"), patientToken, page, 403);
		JsonNode p = call(post("/api/pages"), nurseToken, page, 201);
		String id = p.get("id").asString();
		assertThat(p.get("speakerWords").asString())
			.isEqualTo("Dr A" + run + ", emergency, Resus bay. Dr A" + run + ", emergency, Resus bay.");
		assertThat(p.get("steps").get(0).get("state").asString()).isEqualTo("DONE");
		assertThat(p.get("steps").get(3).get("state").asString()).isEqualTo("WAITING");
		assertThat(call(get("/api/pages/mine"), doctorToken, null, 200).findValuesAsString("id")).contains(id);

		// Nobody answers for longer than the step-up time: the next doctor is paged.
		jdbc.update("UPDATE emergency_page SET paged_at = paged_at - interval '10 minutes' WHERE id = ?::uuid", id);
		paging.stepUp();
		JsonNode after = call(get("/api/pages/" + id), nurseToken, null, 200);
		assertThat(after.get("steps").get(3).get("state").asString()).isEqualTo("DONE");
		String next = after.get("passedTo").asString();
		UUID nextDoctor = jdbc.queryForObject("SELECT doctor_id FROM emergency_page WHERE id = ?::uuid", UUID.class,
				next);
		assertThat(nextDoctor).isNotEqualTo(a);
		// The first doctor can no longer answer it.
		call(post("/api/pages/" + id + "/reply"), doctorToken, Map.of("answer", "COMING"), 409);
		jdbc.update("UPDATE emergency_page SET closed_at = now() WHERE id = ?::uuid", next);

		// "Can't" passes it on at once, to the doctor named.
		String second = call(post("/api/pages"), nurseToken, page, 201).get("id").asString();
		call(post("/api/pages/" + second + "/reply"), doctorB, Map.of("answer", "COMING"), 403);
		JsonNode cant = call(post("/api/pages/" + second + "/reply"), doctorToken,
				Map.of("answer", "CANT", "passTo", b), 200);
		assertThat(cant.get("answer").asString()).isEqualTo("CANT");
		String toB = cant.get("passedTo").asString();
		assertThat(call(get("/api/pages/mine"), doctorB, null, 200).findValuesAsString("id")).contains(toB);
		JsonNode coming = call(post("/api/pages/" + toB + "/reply"), doctorB, Map.of("answer", "COMING"), 200);
		assertThat(coming.get("steps").get(3).get("state").asString()).isEqualTo("SKIPPED");
	}

	@Test
	void alertSettingsKeepTheStepsInOrder() throws Exception {
		JsonNode s = call(get("/api/admin/emergency-settings"), adminToken, null, 200);
		call(get("/api/admin/emergency-settings"), nurseToken, null, 403);
		Map<String, Object> bad = new java.util.HashMap<>(
				Map.of("callAfter", 60, "speakerAfter", 30, "nextAfter", 120, "quietFrom", "22:00", "quietTo", "06:00",
						"voice", "GENERATED", "languages", List.of("English"), "listedWith112", false));
		call(put("/api/admin/emergency-settings"), adminToken, bad, 400);
		Map<String, Object> good = new java.util.HashMap<>(bad);
		good.put("callAfter", s.get("callAfter").asInt());
		good.put("speakerAfter", s.get("speakerAfter").asInt());
		good.put("nextAfter", s.get("nextAfter").asInt());
		good.put("listedWith112", true);
		JsonNode saved = call(put("/api/admin/emergency-settings"), adminToken, good, 200);
		assertThat(saved.get("listedWith112").asBoolean()).isTrue();
	}

	@Test
	void aPartnerSaysWhoIsComingWithNoSignIn() throws Exception {
		JsonNode partner = call(post("/api/admin/partners"), adminToken,
				Map.of("name", "Road safety " + run, "kind", "Road crashes"), 201);
		call(post("/api/admin/partners"), adminToken, Map.of("name", "Road safety " + run, "kind", "x"), 409);
		String code = partner.get("code").asString();
		assertThat(code).matches("[A-Z0-9]{4}-[A-Z0-9]{4}");

		String out = mvc.perform(get("/api/partner-link/" + code))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(json.readTree(out).get("partner").asString()).isEqualTo("Road safety " + run);
		mvc.perform(get("/api/partner-link/NOPE-NOPE")).andExpect(status().isNotFound());
		Map<String, Object> notice = Map.of("what", "ROAD_CRASH", "reds", 1, "ambers", 1, "greens", 0, "etaMinutes",
				25);
		mvc.perform(post("/api/partner-link/" + code + "/notices").contentType(MediaType.APPLICATION_JSON)
			.content(json.writeValueAsString(notice))).andExpect(status().isCreated());
		mvc.perform(post("/api/partner-link/" + code + "/notices").contentType(MediaType.APPLICATION_JSON)
			.content(json
				.writeValueAsString(Map.of("what", "FALL", "reds", 0, "ambers", 0, "greens", 0, "etaMinutes", 5))))
			.andExpect(status().isBadRequest());

		JsonNode board = call(get("/api/er/board"), nurseToken, null, 200);
		JsonNode mine = null;
		for (JsonNode n : board.get("incoming")) {
			if (("Road safety " + run).equals(n.get("from").asString())) {
				mine = n;
			}
		}
		assertThat(mine).isNotNull();
		assertThat(mine.get("people").asInt()).isEqualTo(2);
		call(post("/api/er/notices/" + mine.get("id").asString() + "/seen"), nurseToken, null, 200);

		JsonNode overview = call(get("/api/admin/partners"), adminToken, null, 200);
		JsonNode row = null;
		for (JsonNode p : overview.get("partners")) {
			if (p.get("id").asString().equals(partner.get("id").asString())) {
				row = p;
			}
		}
		assertThat(row.get("thisMonth").asInt()).isEqualTo(1);

		// A new code: the old link stops working.
		call(post("/api/admin/partners/" + partner.get("id").asString() + "/new-code"), adminToken, null, 200);
		mvc.perform(get("/api/partner-link/" + code)).andExpect(status().isNotFound());
	}

	@Test
	void theCrewHoldsShortCallsForHelpAndTheJobIsLookedBack() throws Exception {
		String id = call(post("/api/ambulance/jobs"), nurseToken, call("RED"), 201).get("id").asString();
		call(post("/api/crew/job/hold"), crewToken, Map.of("reason", "Crowd angry at the driver"), 409);
		call(post("/api/ambulance/jobs/" + id + "/dispatch"), nurseToken, Map.of("ambulanceId", van), 200);

		JsonNode held = call(post("/api/crew/job/hold"), crewToken, Map.of("reason", "Crowd angry at the driver"), 200);
		assertThat(held.get("holding").asBoolean()).isTrue();
		assertThat(call(get("/api/ambulance/alerts"), nurseToken, null, 200).findValuesAsString("jobId")).contains(id);
		call(post("/api/crew/job/clear"), crewToken, null, 200);
		call(post("/api/crew/job/clear"), crewToken, null, 409);

		call(post("/api/crew/job/sos"), crewToken, null, 200);
		call(post("/api/ambulance/jobs/" + id + "/sos-seen"), doctorToken, null, 403);
		JsonNode seen = call(post("/api/ambulance/jobs/" + id + "/sos-seen"), nurseToken, null, 200);
		assertThat(seen.get("sosSeenBy").asString()).isEqualTo("Nurse Test");

		// Where the van can go: our beds and other hospitals the admin listed.
		call(post("/api/admin/hospitals"), adminToken,
				Map.of("name", "Teaching hospital " + run, "offers", "Heart lab, ICU", "active", true), 201);
		JsonNode dest = call(get("/api/ambulance/destinations"), crewToken, null, 200);
		assertThat(dest.get("others").findValuesAsString("name")).contains("Teaching hospital " + run);

		// Looking back.
		String onset = java.time.OffsetDateTime.now().minusMinutes(25).toString();
		call(post("/api/ambulance/jobs/" + id + "/onset"), nurseToken,
				Map.of("at", java.time.OffsetDateTime.now().plusHours(1).toString()), 400);
		JsonNode lb = call(post("/api/ambulance/jobs/" + id + "/onset"), nurseToken, Map.of("at", onset), 200);
		assertThat(lb.get("legs").get(0).get("minutes").asInt()).isGreaterThanOrEqualTo(24);
		call(post("/api/ambulance/jobs/" + id + "/lessons"), nurseToken,
				Map.of("kind", "RIGHT", "minutes", 3, "what", "x"), 400);
		JsonNode withLesson = call(
				post("/api/ambulance/jobs/" + id + "/lessons"), nurseToken, Map.of("kind", "LOST", "minutes", 20,
						"what", "The family waited before calling", "action", "Add \"It is free\" to the SMS tips"),
				201);
		String lesson = withLesson.get("lost").get(0).get("id").asString();
		call(post("/api/ambulance/lessons/" + lesson + "/done"), adminToken, null, 200);
		call(post("/api/ambulance/lessons/" + lesson + "/done"), adminToken, null, 409);
		assertThat(call(get("/api/ambulance/jobs/" + id + "/look-back"), adminToken, null, 200).get("lost")
			.get(0)
			.get("doneAt")
			.isNull()).isFalse();
	}

}
