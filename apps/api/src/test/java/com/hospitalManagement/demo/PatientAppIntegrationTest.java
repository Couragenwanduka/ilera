package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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

/**
 * The patient app: signing up, home, profile, medicines, family access and procedure
 * consent.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PatientAppIntegrationTest {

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

	private Patient person(String first, LocalDate dob) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(first);
		p.setLastName("App" + run);
		p.setEmail(first.toLowerCase() + "-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000002");
		p.setAddress("2 Test Road");
		p.setDateOfBirth(dob);
		p.setGender(Patient.Gender.MALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000003");
		p.setEmergencyContactRelationship("Brother");
		return patientService.createPatient(p);
	}

	private String tokenFor(Patient p) {
		return "Bearer " + jwt.generateToken(p.getFirstName().toLowerCase() + "-" + run + "@test.ilera.ng",
				Role.PATIENT.authority());
	}

	private String hospitalNumber(UUID id) {
		return jdbc.queryForObject("SELECT hospital_number FROM patients WHERE id = ?", String.class, id);
	}

	private Map<String, Object> signUp(String email, String password) {
		Map<String, Object> m = new HashMap<>();
		m.put("firstName", "Chidi");
		m.put("lastName", "New" + run);
		m.put("email", email);
		m.put("password", password);
		m.put("phoneNumber", "08000000004");
		m.put("address", "3 Test Road");
		m.put("dateOfBirth", "1995-05-05");
		m.put("gender", "MALE");
		m.put("emergencyContactName", "Ngozi");
		m.put("emergencyContactPhone", "08000000005");
		m.put("emergencyContactRelationship", "Mother");
		m.put("reminders", true);
		return m;
	}

	private JsonNode open(MockHttpServletRequestBuilder req, Object body, int expected) throws Exception {
		req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	@Test
	void aWalkInSignsUpWithTheDeskCodeAndKeepsTheirRecord() throws Exception {
		JsonNode walk = call(post("/api/visits/walk-in"), nurseToken,
				Map.of("name", "Kemi Walk" + run, "phone", "08000000071", "reason", "Cough", "priority", "ROUTINE"),
				201);
		UUID id = UUID.fromString(walk.get("patient").get("id").asString());
		String number = jdbc.queryForObject("SELECT hospital_number FROM patients WHERE id = ?", String.class, id);
		Integer visits = jdbc.queryForObject("SELECT count(*) FROM visit WHERE patient_id = ?", Integer.class, id);
		assertThat(visits).isEqualTo(1);

		// The desk sees the full number only by pressing Call, and that is in the audit
		// log.
		assertThat(call(get("/api/visits/patients/" + id + "/phone"), nurseToken, null, 200).get("phone").asString())
			.isEqualTo("08000000071");
		call(get("/api/visits/patients/" + id + "/phone"), patientToken, null, 403);
		assertThat(jdbc.queryForObject(
				"SELECT count(*) FROM audit_event WHERE patient_id = ? AND path LIKE '%/phone' AND status = 200",
				Integer.class, id))
			.isEqualTo(1);

		assertThat(call(get("/api/visits/patients/" + id + "/app-code"), nurseToken, null, 200).get("hasAccount")
			.asBoolean()).isFalse();
		call(post("/api/visits/patients/" + id + "/app-code"), patientToken, null, 403);
		String code = call(post("/api/visits/patients/" + id + "/app-code"), nurseToken, null, 200).get("code")
			.asString();
		assertThat(code).matches("[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}");
		assertThat(jdbc.queryForObject("SELECT code_hash FROM patient_app_code WHERE patient_id = ?", String.class, id))
			.doesNotContain(code);

		String email = "kemi-" + run + "@test.ilera.ng";
		Map<String, Object> m = signUp(email, "a-good-pass-1");
		m.put("hospitalNumber", number);
		m.put("appCode", "2222-2222");
		open(post("/api/auth/sign-up"), m, 400);
		assertThat(
				jdbc.queryForObject("SELECT wrong_tries FROM patient_app_code WHERE patient_id = ?", Integer.class, id))
			.isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM patients WHERE email_hash = ?", Integer.class,
				patientService.hashEmail(email)))
			.isZero();

		// Lower case and without the dash still works.
		m.put("appCode", code.toLowerCase().replace("-", ""));
		JsonNode made = open(post("/api/auth/sign-up"), m, 201);
		String token = "Bearer " + made.get("token").asString();
		JsonNode profile = call(get("/api/me/profile"), token, null, 200);
		assertThat(profile.get("hospitalNumber").asString()).isEqualTo(number);
		// The desk's name stays; the visit is still on the same record.
		assertThat(jdbc.queryForObject("SELECT last_name FROM patients WHERE id = ?", String.class, id))
			.isEqualTo("Walk" + run);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM visit WHERE patient_id = ?", Integer.class, id))
			.isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT gender FROM patients WHERE id = ?", String.class, id)).isEqualTo("MALE");
		assertThat(call(get("/api/visits/patients/" + id + "/app-code"), nurseToken, null, 200).get("hasAccount")
			.asBoolean()).isTrue();
		call(post("/api/visits/patients/" + id + "/app-code"), nurseToken, null, 409);

		// The code is spent: it cannot open the record a second time.
		Map<String, Object> again = signUp("other-" + run + "@test.ilera.ng", "a-good-pass-1");
		again.put("hospitalNumber", number);
		again.put("appCode", code);
		open(post("/api/auth/sign-up"), again, 400);
	}

	@Test
	void aNewPatientSignsUpAndKeepsTheirProfile() throws Exception {
		String email = "Chidi-" + run + "@Test.ilera.ng";
		open(post("/api/auth/sign-up"), signUp(email, "short"), 400);
		Map<String, Object> noDob = signUp(email, "a-good-pass-1");
		noDob.remove("dateOfBirth");
		open(post("/api/auth/sign-up"), noDob, 400);
		JsonNode made = open(post("/api/auth/sign-up"), signUp(email, "a-good-pass-1"), 201);
		assertThat(made.get("role").asString()).isEqualTo("ROLE_PATIENT");
		open(post("/api/auth/sign-up"), signUp(email.toLowerCase(), "a-good-pass-1"), 409);
		String token = "Bearer " + made.get("token").asString();

		JsonNode home = call(get("/api/me/home"), token, null, 200);
		assertThat(home.get("firstName").asString()).isEqualTo("Chidi");
		assertThat(home.get("nextVisit").isNull()).isTrue();
		assertThat(home.get("dueKobo").asLong()).isZero();
		call(get("/api/me/home"), nurseToken, null, 403);

		JsonNode profile = call(get("/api/me/profile"), token, null, 200);
		assertThat(profile.get("hospitalNumber").asString()).startsWith("PT-");
		assertThat(profile.get("emergencyContactName").asString()).isEqualTo("Ngozi");
		assertThat(profile.get("reminders").asBoolean()).isTrue();
		Map<String, Object> change = new HashMap<>(Map.of("phoneNumber", "08000000009", "address", "4 New Road",
				"emergencyContactName", "Ngozi", "emergencyContactPhone", "08000000005", "emergencyContactRelationship",
				"Mother", "language", "Yorùbá", "reminders", false));
		JsonNode changed = call(put("/api/me/profile"), token, change, 200);
		assertThat(changed.get("address").asString()).isEqualTo("4 New Road");
		assertThat(changed.get("language").asString()).isEqualTo("Yorùbá");
		assertThat(changed.get("reminders").asBoolean()).isFalse();
		// They can still sign in with the email they gave.
		open(post("/api/auth/login"), Map.of("email", email.toLowerCase(), "password", "a-good-pass-1"), 200);
	}

	@Test
	void myMedicinesRemindAtTheTimesISet() throws Exception {
		UUID doc = jdbc.queryForObject("SELECT id FROM doctor WHERE last_name = ?", UUID.class, "A" + run);
		UUID med = UUID.randomUUID();
		jdbc.update(
				"INSERT INTO medicine (id, name, strength, form, shelf, in_stock, reorder_level, allergy_group) VALUES (?, ?, '5 mg', 'tablets', 'T1', 0, 0, ?)",
				med, "Appamol " + run, "app-" + run);
		UUID rx = UUID.randomUUID();
		jdbc.update(
				"INSERT INTO prescription (id, patient_id, prescribed_by, prescribed_at, status) VALUES (?, ?, ?, now(), 'READY')",
				rx, ada.getId(), doc);
		UUID item = UUID.randomUUID();
		jdbc.update(
				"INSERT INTO prescription_item (id, prescription_id, position, medicine_id, directions, quantity) VALUES (?, ?, 1, ?, 'One tablet twice a day', 28)",
				item, rx, med);

		JsonNode meds = call(get("/api/me/medicines"), patientToken, null, 200);
		assertThat(meds.get("medicines")).hasSize(1);
		assertThat(meds.get("medicines").get(0).get("directions").asString()).isEqualTo("One tablet twice a day");
		assertThat(meds.get("total").asInt()).isZero();
		call(post("/api/me/medicines/" + item + "/doses"), patientToken, Map.of("time", "08:00", "taken", true), 400);
		call(put("/api/me/medicines/" + item + "/times"), patientToken, Map.of("times", List.of("20:00", "08:00")),
				200);
		JsonNode after = call(post("/api/me/medicines/" + item + "/doses"), patientToken,
				Map.of("time", "08:00", "taken", true), 200);
		assertThat(after.get("taken").asInt()).isEqualTo(1);
		assertThat(after.get("total").asInt()).isEqualTo(2);
		assertThat(after.get("medicines").get(0).get("today").get(0).get("time").asString()).startsWith("08:00");

		JsonNode home = call(get("/api/me/home"), patientToken, null, 200);
		assertThat(home.get("dosesTaken").asInt()).isEqualTo(1);
		assertThat(home.get("readyToCollect").asInt()).isEqualTo(1);

		String other = tokenFor(person("Bola", LocalDate.of(1960, 3, 3)));
		call(put("/api/me/medicines/" + item + "/times"), other, Map.of("times", List.of("09:00")), 404);
	}

	@Test
	void familyActForEachOtherOnlyAfterSayingYes() throws Exception {
		Patient bola = person("Bola", LocalDate.of(1960, 3, 3));
		String bolaToken = tokenFor(bola);
		String number = hospitalNumber(bola.getId());

		call(post("/api/me/family"), patientToken,
				Map.of("hospitalNumber", number, "dateOfBirth", "1961-03-03", "relation", "Father"), 404);
		call(get("/api/appointments/patient/" + bola.getId()), patientToken, null, 403);
		JsonNode asked = call(post("/api/me/family"), patientToken,
				Map.of("hospitalNumber", number, "dateOfBirth", "1960-03-03", "relation", "Father"), 201);
		assertThat(asked.get("iActFor")).isEmpty();
		call(post("/api/me/family"), patientToken,
				Map.of("hospitalNumber", number, "dateOfBirth", "1960-03-03", "relation", "Father"), 409);
		call(get("/api/me/family/" + bola.getId() + "/stay"), patientToken, null, 403);

		JsonNode waiting = call(get("/api/me/family"), bolaToken, null, 200).get("waitingForMe");
		assertThat(waiting).hasSize(1);
		String link = waiting.get(0).get("id").asString();
		call(post("/api/me/family/" + link + "/yes"), patientToken, null, 404);
		call(post("/api/me/family/" + link + "/yes"), bolaToken, null, 200);

		// Booking and the bill, yes. Results and consents stay with Bola.
		call(get("/api/appointments/patient/" + bola.getId()), patientToken, null, 200);
		call(get("/api/billing/patients/" + bola.getId()), patientToken, null, 200);
		call(get("/api/patients/" + bola.getId() + "/consents"), patientToken, null, 403);

		// Bola goes into hospital: Ada follows the stay.
		String wardId = UUID.randomUUID().toString();
		String bedId = UUID.randomUUID().toString();
		jdbc.update("INSERT INTO ward (id, code, name, position) VALUES (?::uuid, ?, ?, 99)", wardId, "F" + run,
				"Test ward " + run);
		jdbc.update("INSERT INTO bed (id, ward_id, label, position) VALUES (?::uuid, ?::uuid, 'Bed 4', 1)", bedId,
				wardId);
		String admission = call(post("/api/admissions"), doctorToken,
				Map.of("patientId", bola.getId(), "wardId", wardId, "reason", "Slow heart"), 201)
			.get("id")
			.asString();
		call(post("/api/admissions/" + admission + "/bed"), adminToken, Map.of("bedId", bedId), 200);
		JsonNode stay = call(get("/api/me/family/" + bola.getId() + "/stay"), patientToken, null, 200);
		assertThat(stay.get("bed").asString()).isEqualTo("Bed 4");
		assertThat(stay.get("day").asInt()).isEqualTo(1);
		assertThat(call(get("/api/me/home"), patientToken, null, 200).get("family").get(0).get("kind").asString())
			.isEqualTo("STAY");
		assertThat(stay.get("dueKobo").isNull()).isFalse();

		// Bola keeps the stay shared but takes back the bill and visits. Only Bola can
		// change it.
		Map<String, Object> less = Map.of("visits", false, "bill", false, "stay", true, "ambulance", true);
		call(put("/api/me/family/" + link + "/access"), patientToken, less, 404);
		JsonNode changed = call(put("/api/me/family/" + link + "/access"), bolaToken, less, 200);
		assertThat(changed.get("actForMe").get(0).get("access").get("bill").asBoolean()).isFalse();
		assertThat(call(get("/api/me/family"), patientToken, null, 200).get("iActFor")
			.get(0)
			.get("access")
			.get("visits")
			.asBoolean()).isFalse();
		call(get("/api/billing/patients/" + bola.getId()), patientToken, null, 403);
		call(get("/api/appointments/patient/" + bola.getId()), patientToken, null, 403);
		JsonNode noMoney = call(get("/api/me/family/" + bola.getId() + "/stay"), patientToken, null, 200);
		assertThat(noMoney.get("dueKobo").isNull()).isTrue();
		noMoney.get("days").forEach((d) -> assertThat(d.get("kobo").isNull()).isTrue());
		// Without the stay, it is not on Ada's home screen either.
		call(put("/api/me/family/" + link + "/access"), bolaToken,
				Map.of("visits", false, "bill", false, "stay", false, "ambulance", true), 200);
		call(get("/api/me/family/" + bola.getId() + "/stay"), patientToken, null, 403);
		assertThat(call(get("/api/me/home"), patientToken, null, 200).get("family")).isEmpty();
		assertThat(call(get("/api/me/family"), patientToken, null, 200).get("iActFor").get(0).get("stay").isNull())
			.isTrue();

		// Bola can end it at any time.
		call(delete("/api/me/family/" + link), bolaToken, null, 200);
		call(get("/api/me/family/" + bola.getId() + "/stay"), patientToken, null, 403);
		call(get("/api/appointments/patient/" + bola.getId()), patientToken, null, 403);

		// The desk can link a child in person, with a note.
		Patient child = person("Tobi", LocalDate.now().minusYears(6));
		call(post("/api/admin/family-links"), adminToken, Map.of("holderId", ada.getId(), "memberId", child.getId(),
				"relation", "Daughter", "note", "Birth certificate seen"), 201);
		assertThat(call(get("/api/me/family"), patientToken, null, 200).get("iActFor").findValuesAsString("name"))
			.contains("Tobi App" + run);
	}

	@Test
	void thePatientSignsConsentWithTheNurseBesideThem() throws Exception {
		UUID doc = jdbc.queryForObject("SELECT id FROM doctor WHERE last_name = ?", UUID.class, "A" + run);
		UUID theatre = jdbc.queryForObject("INSERT INTO theatre (name, position) VALUES (?, 90) RETURNING id",
				UUID.class, "T-" + run);
		UUID surgery = UUID.randomUUID();
		jdbc.update(
				"""
						INSERT INTO surgery (id, patient_id, procedure, urgency, theatre_id, starts_at, ends_at, surgeon_id, status, booked_at)
						VALUES (?, ?, 'Pacemaker fitting', 'PLANNED', ?, now() + interval '1 day', now() + interval '1 day 90 minutes', ?, 'BOOKED', now())
						""",
				surgery, ada.getId(), theatre, doc);
		call(get("/api/me/consents/" + surgery), patientToken, null, 404);

		Map<String, Object> form = Map.of("whatHappens", "A small device goes under the skin.", "why",
				"Your heart beats too slowly at times.", "risks", "Some bruising is common.", "ifNo",
				"Medicines can help for a while.");
		call(put("/api/surgeries/" + surgery + "/consent-form"), nurseToken, form, 403);
		call(put("/api/surgeries/" + surgery + "/consent-form"), doctorToken, form, 200);
		JsonNode mine = call(get("/api/me/consents/" + surgery), patientToken, null, 200);
		assertThat(mine.get("procedure").asString()).isEqualTo("Pacemaker fitting");
		assertThat(mine.get("nurseHereNow").asBoolean()).isFalse();
		call(post("/api/me/consents/" + surgery + "/sign"), patientToken, Map.of("understood", true, "nurseHere", true),
				409);

		call(post("/api/surgeries/" + surgery + "/consent-form/with-me"), nurseToken, null, 200);
		call(post("/api/me/consents/" + surgery + "/sign"), patientToken,
				Map.of("understood", false, "nurseHere", true), 400);
		JsonNode asked = call(post("/api/me/consents/" + surgery + "/questions"), patientToken,
				Map.of("text", "Can I drive after?"), 200);
		String q = asked.get("questions").get(0).get("id").asString();
		assertThat(asked.get("questions").get(0).get("answer").isNull()).isTrue();
		assertThat(call(get("/api/menu-counts"), doctorToken, null, 200).toString()).contains("\"/theatre\":1");
		// Only a doctor answers, once; the answer is kept as written.
		call(post("/api/surgeries/" + surgery + "/consent-questions/" + q + "/answer"), nurseToken,
				Map.of("text", "No"), 403);
		JsonNode answered = call(post("/api/surgeries/" + surgery + "/consent-questions/" + q + "/answer"), doctorToken,
				Map.of("text", "Not for a week. We will check the wound first."), 200);
		assertThat(answered.get("questions").get(0).get("answer").asString()).startsWith("Not for a week");
		assertThat(answered.get("questions").get(0).get("answeredBy").isNull()).isFalse();
		call(post("/api/surgeries/" + surgery + "/consent-questions/" + q + "/answer"), doctorToken,
				Map.of("text", "Changed"), 409);
		assertThat(call(get("/api/me/consents/" + surgery), patientToken, null, 200).get("questions")
			.get(0)
			.get("answer")
			.asString()).startsWith("Not for a week");
		JsonNode signed = call(post("/api/me/consents/" + surgery + "/sign"), patientToken,
				Map.of("understood", true, "nurseHere", true), 200);
		assertThat(signed.get("signedAt").isNull()).isFalse();
		assertThat(signed.get("withNurse").asString()).isEqualTo("Nurse Test");
		UUID ticked = jdbc.queryForObject(
				"SELECT done_by FROM surgery_check WHERE surgery_id = ? AND check_key = 'CONSENT'", UUID.class,
				surgery);
		assertThat(ticked)
			.isEqualTo(jdbc.queryForObject("SELECT id FROM staff WHERE staff_number = ?", UUID.class, "N-" + run));
		call(post("/api/me/consents/" + surgery + "/sign"), patientToken, Map.of("understood", true, "nurseHere", true),
				409);
		call(put("/api/surgeries/" + surgery + "/consent-form"), doctorToken, form, 409);

		String other = tokenFor(person("Bola", LocalDate.of(1960, 3, 3)));
		call(get("/api/me/consents/" + surgery), other, null, 404);
		assertThat(call(get("/api/me/consents"), patientToken, null, 200)).hasSize(1);
	}

}
