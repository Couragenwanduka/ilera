package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Ordering tests, reporting, sign-off and what the patient can see, against Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LabIntegrationTest {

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
	JwtUtil jwt;

	@Autowired
	ObjectMapper json;

	String run;

	Patient ada;

	String patientToken;

	String doctorToken;

	String otherDoctorToken;

	String nurseToken;

	String labToken;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		doctorToken = doctor("A");
		otherDoctorToken = doctor("B");
		nurseToken = staff(Role.NURSE);
		labToken = staff(Role.LAB);

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Lab" + run);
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
		String email = role.name().toLowerCase() + "-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff(role.name().charAt(0) + "-" + run, "Test", role.name(), role,
				"Unit", email, "08000000011", PASSWORD));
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

	private Map<String, Object> order(String... tests) {
		return Map.of("patientId", ada.getId(), "tests", List.of(tests), "priority", "ROUTINE");
	}

	private Map<String, Object> lipid(String ldl, String flag) {
		return Map.of("values", List.of(
				Map.of("label", "LDL", "value", ldl, "unit", "mmol/L", "range", "Under 3.0", "flag", flag),
				Map.of("label", "HDL", "value", "1.4", "unit", "mmol/L", "range", "Over 1.2", "flag", "NORMAL")));
	}

	@Test
	void onlyDoctorsOrderAndTheSameTestIsNotOrderedTwice() throws Exception {
		JsonNode made = call(post("/api/orders"), doctorToken, order("LIPID", "FBC"), 201);
		assertThat(made.size()).isEqualTo(2);
		assertThat(made.get(0).get("reference").asString()).startsWith("LAB-");
		assertThat(made.get(0).get("status").asString()).isEqualTo("ORDERED");

		call(post("/api/orders"), doctorToken, order("LIPID"), 409);
		call(post("/api/orders"), doctorToken, order("NOPE"), 400);
		call(post("/api/orders"), nurseToken, order("HBA1C"), 403);
		call(get("/api/orders"), patientToken, null, 403);

		// The lab sees open orders; the doctor sees their own.
		assertThat(call(get("/api/orders"), labToken, null, 200).findValues("id").stream().map(JsonNode::asString))
			.contains(made.get(0).get("id").asString());
		assertThat(call(get("/api/orders"), doctorToken, null, 200).size()).isEqualTo(2);
	}

	@Test
	void theLabReportsTheDoctorSignsAndOnlyThenThePatientSeesIt() throws Exception {
		String orderId = call(post("/api/orders"), doctorToken, order("LIPID"), 201).get(0).get("id").asString();
		call(post("/api/orders/" + orderId + "/collect"), nurseToken, null, 200);
		call(post("/api/orders/" + orderId + "/result"), doctorToken, lipid("3.8", "HIGH"), 403);
		JsonNode result = call(post("/api/orders/" + orderId + "/result"), labToken, lipid("3.8", "HIGH"), 201);
		String resultId = result.get("id").asString();
		assertThat(result.get("worstFlag").asString()).isEqualTo("HIGH");

		JsonNode review = call(get("/api/results/to-review"), doctorToken, null, 200);
		assertThat(review.findValues("id").stream().map(JsonNode::asString)).contains(resultId);

		// Not signed yet: the patient sees nothing.
		assertThat(call(get("/api/patients/" + ada.getId() + "/results"), patientToken, null, 200).size()).isZero();

		call(post("/api/results/" + resultId + "/sign"), doctorToken, Map.of("patientMessage", " "), 400);
		call(post("/api/results/" + resultId + "/sign"), otherDoctorToken, Map.of("patientMessage", "Fine."), 403);
		call(post("/api/results/" + resultId + "/sign"), doctorToken,
				Map.of("patientMessage", "Your cholesterol is a little high."), 200);

		JsonNode mine = call(get("/api/patients/" + ada.getId() + "/results"), patientToken, null, 200);
		assertThat(mine.size()).isEqualTo(1);
		assertThat(mine.get(0).get("message").asString()).isEqualTo("Your cholesterol is a little high.");
		assertThat(call(get("/api/results/to-review"), doctorToken, null, 200).findValues("id")
			.stream()
			.map(JsonNode::asString)).doesNotContain(resultId);
	}

	@Test
	void aSecondResultShowsTheTrendAndCriticalResultsComeFirst() throws Exception {
		String first = call(post("/api/orders"), doctorToken, order("LIPID"), 201).get(0).get("id").asString();
		String r1 = call(post("/api/orders/" + first + "/result"), labToken, lipid("4.4", "HIGH"), 201).get("id")
			.asString();
		call(post("/api/results/" + r1 + "/sign"), doctorToken, Map.of("patientMessage", "Seen."), 200);

		String second = call(post("/api/orders"), doctorToken, order("LIPID"), 201).get(0).get("id").asString();
		JsonNode r2 = call(post("/api/orders/" + second + "/result"), labToken, lipid("3.8", "HIGH"), 201);
		JsonNode ldl = r2.get("values").get(0);
		assertThat(ldl.get("history").size()).isEqualTo(2);
		assertThat(ldl.get("history").get(0).get("value").asDouble()).isEqualTo(4.4);

		String k = call(post("/api/orders"), doctorToken, order("UE"), 201).get(0).get("id").asString();
		call(post("/api/orders/" + k + "/result"), labToken, Map.of("values", List.of(Map.of("label", "Potassium",
				"value", "6.9", "unit", "mmol/L", "range", "3.5-5.0", "flag", "CRITICAL"))), 201);
		JsonNode review = call(get("/api/results/to-review"), doctorToken, null, 200);
		assertThat(review.get(0).get("worstFlag").asString()).isEqualTo("CRITICAL");
	}

	private JsonNode critical(String token) throws Exception {
		return call(get("/api/menu-counts"), token, null, 200).get("critical");
	}

	@Test
	void aCriticalValueAlertsTheOrderingDoctorUntilTheySayTheySawIt() throws Exception {
		String k = call(post("/api/orders"), doctorToken, order("UE"), 201).get(0).get("id").asString();
		String id = call(post("/api/orders/" + k + "/result"), labToken, Map.of("values", List.of(Map.of("label",
				"Potassium", "value", "6.9", "unit", "mmol/L", "range", "3.5-5.0", "flag", "CRITICAL"))), 201)
			.get("id")
			.asString();
		assertThat(critical(doctorToken).findValues("resultId").stream().map(JsonNode::asString)).contains(id);
		assertThat(critical(otherDoctorToken).findValues("resultId").stream().map(JsonNode::asString))
			.doesNotContain(id);
		assertThat(call(get("/api/results/to-review"), doctorToken, null, 200).get(0).get("criticalUnseen").asBoolean())
			.isTrue();

		call(post("/api/results/" + id + "/critical-seen"), otherDoctorToken, null, 403);
		call(post("/api/results/" + id + "/critical-seen"), nurseToken, null, 403);
		JsonNode seen = call(post("/api/results/" + id + "/critical-seen"), doctorToken, null, 200);
		assertThat(seen.get("criticalSeenAt").isNull()).isFalse();
		assertThat(critical(doctorToken).findValues("resultId").stream().map(JsonNode::asString)).doesNotContain(id);

		// A normal result has nothing to mark seen.
		String fbc = call(post("/api/orders"), doctorToken, order("LIPID"), 201).get(0).get("id").asString();
		String normal = call(post("/api/orders/" + fbc + "/result"), labToken, lipid("2.1", "NORMAL"), 201).get("id")
			.asString();
		call(post("/api/results/" + normal + "/critical-seen"), doctorToken, null, 409);
	}

	@Test
	void aCorrectionKeepsTheOldReportAndTakesBackTheSignOff() throws Exception {
		String orderId = call(post("/api/orders"), doctorToken, order("LIPID"), 201).get(0).get("id").asString();
		String id = call(post("/api/orders/" + orderId + "/result"), labToken, lipid("3.8", "HIGH"), 201).get("id")
			.asString();
		call(post("/api/results/" + id + "/sign"), doctorToken, Map.of("patientMessage", "A little high."), 200);
		assertThat(call(get("/api/patients/" + ada.getId() + "/results"), patientToken, null, 200).size()).isEqualTo(1);
		assertThat(
				call(get("/api/lab/sent"), labToken, null, 200).findValues("resultId").stream().map(JsonNode::asString))
			.contains(id);
		call(get("/api/lab/sent"), doctorToken, null, 403);

		Map<String, Object> fix = Map
			.of("reason", "Wrong sample: re-run on the right tube", "report", Map.of("values", List
				.of(Map.of("label", "LDL", "value", "8.9", "unit", "mmol/L", "range", "< 3.0", "flag", "CRITICAL"))));
		call(post("/api/results/" + id + "/correct"), doctorToken, fix, 403);
		call(post("/api/results/" + id + "/correct"), labToken, Map.of("reason", " ", "report", fix.get("report")),
				400);
		JsonNode fixed = call(post("/api/results/" + id + "/correct"), labToken, fix, 200);
		assertThat(fixed.get("values").get(0).get("value").asString()).isEqualTo("8.9");
		assertThat(fixed.get("signedAt").isNull()).isTrue();
		JsonNode c = fixed.get("corrections").get(0);
		assertThat(c.get("reason").asString()).startsWith("Wrong sample");
		assertThat(c.get("wasSigned").asBoolean()).isTrue();
		assertThat(c.get("oldValues").get(0).get("value").asString()).isEqualTo("3.8");
		assertThat(c.get("oldValues").get(0).get("flag").asString()).isEqualTo("HIGH");

		// The patient no longer sees it, the doctor must sign again, and the new critical
		// value alerts them.
		assertThat(call(get("/api/patients/" + ada.getId() + "/results"), patientToken, null, 200).size()).isZero();
		JsonNode review = call(get("/api/results/to-review"), doctorToken, null, 200);
		JsonNode mine = null;
		for (JsonNode x : review) {
			if (x.get("id").asString().equals(id)) {
				mine = x;
			}
		}
		assertThat(mine).isNotNull();
		assertThat(mine.get("corrected").asBoolean()).isTrue();
		assertThat(critical(doctorToken).findValues("resultId").stream().map(JsonNode::asString)).contains(id);
		call(post("/api/results/" + id + "/sign"), doctorToken, Map.of("patientMessage", "Please come in today."), 200);
		assertThat(critical(doctorToken).findValues("resultId").stream().map(JsonNode::asString)).doesNotContain(id);
	}

	@Test
	void staffFindPatientsByNumberAndPatientsCannotSearch() throws Exception {
		JsonNode found = call(get("/api/patient-search").param("q", ada.getHospitalNumber()), nurseToken, null, 200);
		assertThat(found.get(0).get("id").asString()).isEqualTo(ada.getId().toString());
		call(get("/api/patient-search").param("q", "ada"), patientToken, null, 403);
		call(get("/api/patient-search").param("q", "a"), doctorToken, null, 400);
	}

}
