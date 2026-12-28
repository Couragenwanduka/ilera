package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.HashMap;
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

/** Recording a death, the record locking, and releasing the body. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DeathIntegrationTest {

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

	private UUID nurseId() {
		return jdbc.queryForObject("SELECT id FROM staff WHERE staff_number = ?", UUID.class, "N-" + run);
	}

	private UUID adminId() {
		return jdbc.queryForObject("SELECT id FROM admin WHERE last_name = ?", UUID.class, "Manager" + run);
	}

	private String admitAda() throws Exception {
		String wardId = UUID.randomUUID().toString();
		String bedId = UUID.randomUUID().toString();
		jdbc.update("INSERT INTO ward (id, code, name, position) VALUES (?::uuid, ?, ?, 99)", wardId, "D" + run,
				"Test ward " + run);
		jdbc.update("INSERT INTO bed (id, ward_id, label, position) VALUES (?::uuid, ?::uuid, 'Bed 6', 1)", bedId,
				wardId);
		jdbc.update("INSERT INTO price (kind, code, amount_kobo) VALUES ('BED_NIGHT', ?, 2000000)", "D" + run);
		String admission = call(post("/api/admissions"), doctorToken,
				Map.of("patientId", ada.getId(), "wardId", wardId, "reason", "Stroke"), 201)
			.get("id")
			.asString();
		call(post("/api/admissions/" + admission + "/bed"), adminToken, Map.of("bedId", bedId), 200);
		return admission;
	}

	private Map<String, Object> death(boolean police) {
		OffsetDateTime died = OffsetDateTime.now().minusMinutes(40);
		Map<String, Object> m = new HashMap<>();
		m.put("patientId", ada.getId());
		m.put("diedAt", died.toString());
		m.put("checkedWith", nurseId());
		m.put("cause", "1a Bleeding in the brain (stroke)");
		m.put("needsPolice", police);
		m.put("familyToldAt", died.plusMinutes(20).toString());
		m.put("familyToldHow", "IN_PERSON");
		m.put("familyToldWho", "Kin, sister");
		m.put("burialToday", true);
		return m;
	}

	@Test
	void aDeathOnTheWardIsSignedAndLocksTheRecord() throws Exception {
		String admission = admitAda();
		UUID doc = jdbc.queryForObject("SELECT id FROM doctor WHERE last_name = ?", UUID.class, "A" + run);
		jdbc.update(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), current_date + 7, '10:00', 'CONFIRMED', ?, ?, now())
						""",
				doc, ada.getId());

		JsonNode prep = call(get("/api/deaths/prepare?patientId=" + ada.getId()), doctorToken, null, 200);
		assertThat(prep.get("ward").asString()).isEqualTo("Test ward " + run);
		assertThat(prep.get("nextOfKin").get("name").asString()).isEqualTo("Kin");
		assertThat(prep.get("surgeryInLast24Hours").asBoolean()).isFalse();
		call(get("/api/deaths/prepare?patientId=" + ada.getId()), nurseToken, null, 403);

		// The second checker is picked from colleagues: names and roles only.
		JsonNode colleagues = call(get("/api/colleagues"), doctorToken, null, 200);
		assertThat(colleagues.findValuesAsString("role")).contains("NURSE", "DOCTOR");
		assertThat(colleagues.get(0).has("phone")).isFalse();
		call(get("/api/colleagues"), patientToken, null, 403);

		call(post("/api/deaths"), nurseToken, death(false), 403);
		Map<String, Object> self = death(false);
		self.put("checkedWith", doc);
		call(post("/api/deaths"), doctorToken, self, 400);
		Map<String, Object> noCause = death(false);
		noCause.put("cause", " ");
		call(post("/api/deaths"), doctorToken, noCause, 400);
		Map<String, Object> toldBefore = death(false);
		toldBefore.put("familyToldAt", OffsetDateTime.now().minusHours(2).toString());
		call(post("/api/deaths"), doctorToken, toldBefore, 400);

		// A prescription not yet handed over, with its line on the bill.
		UUID med = jdbc.queryForObject("""
				INSERT INTO medicine (id, name, strength, form, shelf, in_stock, reorder_level, allergy_group)
				VALUES (gen_random_uuid(), ?, '5 mg', 'tablets', 'D1', 10, 0, ?) RETURNING id
				""", UUID.class, "Deathamol " + run, "dgroup-" + run);
		UUID rx = jdbc.queryForObject(
				"""
						INSERT INTO prescription (id, patient_id, prescribed_by, prescribed_at, status) VALUES (gen_random_uuid(), ?, ?, now(), 'READY')
						RETURNING id
						""",
				UUID.class, ada.getId(), doc);
		UUID item = jdbc.queryForObject("""
				INSERT INTO prescription_item (id, prescription_id, position, medicine_id, directions, quantity)
				VALUES (gen_random_uuid(), ?, 1, ?, 'One a day', 7) RETURNING id
				""", UUID.class, rx, med);
		jdbc.update(
				"""
						INSERT INTO charge (id, patient_id, kind, description, quantity, unit_kobo, amount_kobo, source_type, source_id, status, created_at)
						VALUES (gen_random_uuid(), ?, 'MEDICINE', 'Deathamol', 7, 10000, 70000, 'RX_ITEM', ?, 'OPEN', now())
						""",
				ada.getId(), item);

		JsonNode signed = call(post("/api/deaths"), doctorToken, death(false), 201);
		assertThat(signed.get("reference").asString()).startsWith("DR-");

		// The sample certificate: the doctor writes the chain of causes once.
		String certDeath = signed.get("id").asString();
		String cert = "/api/deaths/" + certDeath + "/certificate";
		call(get(cert), doctorToken, null, 204);
		Map<String, Object> gap = new java.util.HashMap<>(Map.of("a", Map.of("condition", "Condition A"), "c",
				Map.of("condition", "Condition C"), "manner", "NATURAL", "autopsy", "NO", "mdcnNumber", "MDCN/TEST/1"));
		call(post(cert), doctorToken, gap, 400);
		Map<String, Object> ok = new java.util.HashMap<>(gap);
		ok.put("b", Map.of("condition", "Condition B", "interval", "3 days"));
		call(post(cert), nurseToken, ok, 403);
		JsonNode written = call(post(cert), doctorToken, ok, 200);
		assertThat(written.get("number").asString()).startsWith("MCCD-");
		assertThat(written.get("chain")).hasSize(3);
		assertThat(written.get("chain").get(1).get("interval").asString()).isEqualTo("3 days");
		call(post(cert), doctorToken, ok, 409);
		assertThat(call(get(cert), nurseToken, null, 200).get("chain")).hasSize(3);
		assertThat(call(get(cert), adminToken, null, 200).get("chain").isNull()).isTrue();
		assertThat(jdbc.queryForObject("SELECT status FROM prescription WHERE id = ?", String.class, rx))
			.isEqualTo("CANCELLED");
		assertThat(jdbc.queryForObject("SELECT status FROM charge WHERE source_id = ?", String.class, item))
			.isEqualTo("VOID");

		// The morning call to the family is due tomorrow at 09:00, Lagos time.
		String deathId = signed.get("id").asString();
		assertThat(OffsetDateTime.parse(signed.get("familyCallDueAt").asString())
			.atZoneSameInstant(java.time.ZoneId.of("Africa/Lagos"))
			.toLocalTime()).isEqualTo(java.time.LocalTime.of(9, 0));
		call(post("/api/deaths/" + deathId + "/family-call"), patientToken, Map.of("note", "x"), 403);
		JsonNode called = call(post("/api/deaths/" + deathId + "/family-call"), nurseToken,
				Map.of("note", "Spoke to her brother"), 200);
		assertThat(called.get("familyCallNote").asString()).isEqualTo("Spoke to her brother");
		assertThat(called.get("familyCalledBy").asString()).isNotBlank();
		call(post("/api/deaths/" + deathId + "/family-call"), adminToken, null, 409);
		assertThat(signed.get("cause").asString()).contains("stroke");
		assertThat(signed.get("bed").asString()).isEqualTo("Bed 6");
		call(post("/api/deaths"), doctorToken, death(false), 409);

		assertThat(jdbc.queryForObject("SELECT status FROM admission WHERE id = ?::uuid", String.class, admission))
			.isEqualTo("DISCHARGED");
		assertThat(jdbc.queryForObject(
				"SELECT b.state FROM admission a JOIN bed b ON b.id = a.bed_id WHERE a.id = ?::uuid", String.class,
				admission))
			.isEqualTo("CLEANING");
		assertThat(
				jdbc.queryForObject("SELECT count(*) FROM appointment WHERE patient_id = ? AND status <> 'CANCELLED'",
						Integer.class, ada.getId()))
			.isZero();
		// The nights up to the death are on the bill; nothing after.
		assertThat(jdbc.queryForObject(
				"SELECT count(*) FROM charge WHERE source_type = 'ADMISSION_NIGHT' AND patient_id = ?", Integer.class,
				ada.getId()))
			.isEqualTo(1);

		// The record is read only now.
		JsonNode refused = call(post("/api/admissions"), doctorToken,
				Map.of("patientId", ada.getId(), "wardId",
						jdbc.queryForObject("SELECT ward_id FROM admission WHERE id = ?::uuid", UUID.class, admission),
						"reason", "x"),
				409);
		assertThat(refused.get("error").asString()).contains("read only");
		call(post("/api/records/" + ada.getId() + "/allergies"), doctorToken,
				Map.of("substance", "Penicillin " + run, "reaction", "Rash"), 409);
		mvc.perform(get("/api/patients/" + ada.getId() + "/visit-notes").header("Authorization", patientToken))
			.andExpect(status().is4xxClientError());

		// The desk sees it, without the cause.
		JsonNode desk = call(get("/api/deaths/patient/" + ada.getId()), adminToken, null, 200);
		assertThat(desk.get("cause").isNull()).isTrue();
		assertThat(call(get("/api/deaths"), adminToken, null, 200).findValuesAsString("reference"))
			.contains(signed.get("reference").asString());
		call(get("/api/deaths"), patientToken, null, 403);
	}

	@Test
	void releaseWaitsForThePoliceAndTheIdButNeverTheBill() throws Exception {
		jdbc.update(
				"""
						INSERT INTO charge (id, patient_id, kind, description, quantity, unit_kobo, amount_kobo, source_type, source_id, status, created_at)
						VALUES (gen_random_uuid(), ?, 'VISIT', 'Clinic visit', 1, 1000000, 1000000, 'VISIT', gen_random_uuid(), 'OPEN', now())
						""",
				ada.getId());
		String id = call(post("/api/deaths"), doctorToken, death(true), 201).get("id").asString();
		// The desk can record the call to the family, under its own name.
		assertThat(call(post("/api/deaths/" + id + "/family-call"), adminToken, null, 200).get("familyCalledBy")
			.asString()).isNotBlank();

		call(post("/api/deaths/" + id + "/mortuary"), nurseToken, null, 200);
		call(post("/api/deaths/" + id + "/form"), adminToken, null, 409);
		call(post("/api/deaths/" + id + "/id-check"), nurseToken,
				Map.of("kinName", "Kin", "relation", "Sister", "idKind", "NIN"), 403);
		call(post("/api/deaths/" + id + "/id-check"), adminToken,
				Map.of("kinName", "Kin", "relation", "Sister", "idKind", "NIN"), 200);
		call(post("/api/deaths/" + id + "/form"), adminToken, null, 200);
		JsonNode waiting = call(post("/api/deaths/" + id + "/release"), adminToken, null, 409);
		assertThat(waiting.get("error").asString()).contains("Police");

		call(post("/api/deaths/" + id + "/police-cleared"), nurseToken, Map.of("reference", "PR-1"), 403);
		call(post("/api/deaths/" + id + "/police-cleared"), doctorToken, Map.of("reference", "PR-1"), 200);
		call(post("/api/deaths/" + id + "/police-cleared"), doctorToken, Map.of("reference", "PR-1"), 409);

		call(post("/api/deaths/" + id + "/belongings"), adminToken,
				Map.of("items", List.of("A bag"), "secondBy", adminId()), 400);
		call(post("/api/deaths/" + id + "/belongings"), adminToken,
				Map.of("items", List.of("A bag", "A watch"), "secondBy", nurseId()), 200);
		call(post("/api/deaths/" + id + "/bill-talk"), adminToken, Map.of("when", "PLAN"), 200);

		JsonNode out = call(post("/api/deaths/" + id + "/release"), adminToken, null, 200);
		assertThat(out.get("release").get("releasedTo").asString()).isEqualTo("Kin");
		assertThat(out.get("release").get("billLeftKobo").asLong()).isEqualTo(1000000);
		assertThat(out.get("release").get("billTalk").asString()).isEqualTo("PLAN");
		assertThat(out.get("release").get("belongings")).hasSize(2);
		assertThat(out.get("release").get("idKind").asString()).isEqualTo("NIN");
		call(post("/api/deaths/" + id + "/release"), adminToken, null, 409);
	}

	@Test
	void someoneUnknownWhoDiesInEmergencyIsLinkedAfter() throws Exception {
		jdbc.update("UPDATE er_case SET bay = NULL WHERE status = 'OPEN'");
		String caseId = call(post("/api/er/cases"), nurseToken, Map.of("description", "Unknown woman, about 40",
				"complaint", "Found collapsed", "arrivedBy", "POLICE", "colour", "RED", "weaponWound", false), 201)
			.get("id")
			.asString();
		Map<String, Object> in = death(true);
		in.remove("patientId");
		in.put("erCaseId", caseId);
		in.put("familyToldWho", "Police officer at the door");
		in.put("familyToldHow", "CALL");
		String id = call(post("/api/deaths"), doctorToken, in, 201).get("id").asString();
		JsonNode c = call(get("/api/er/cases/" + caseId), doctorToken, null, 200);
		assertThat(c.get("outcome").asString()).isEqualTo("DIED");
		JsonNode d = call(get("/api/deaths/" + id), adminToken, null, 200);
		assertThat(d.get("description").asString()).isEqualTo("Unknown woman, about 40");

		call(post("/api/deaths/" + id + "/id-check"), adminToken,
				Map.of("kinName", "Kin", "relation", "Sister", "idKind", "VOTERS"), 200);
		call(post("/api/deaths/" + id + "/form"), adminToken, null, 200);
		call(post("/api/deaths/" + id + "/police-cleared"), adminToken, Map.of("reference", "PR-2"), 200);
		assertThat(call(post("/api/deaths/" + id + "/release"), adminToken, null, 409).get("error").asString())
			.contains("Link");

		call(post("/api/er/cases/" + caseId + "/link"), adminToken, Map.of("patientId", ada.getId()), 204);
		assertThat(jdbc.queryForObject("SELECT died_at IS NOT NULL FROM patients WHERE id = ?", Boolean.class,
				ada.getId()))
			.isTrue();
		call(post("/api/deaths/" + id + "/release"), adminToken, null, 200);
	}

}
