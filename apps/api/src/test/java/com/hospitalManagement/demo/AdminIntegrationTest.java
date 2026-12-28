package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The admin's tools: staff and setup codes, the activity log, the day's visits and
 * accounts.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminIntegrationTest {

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
	JwtUtil jwt;

	@Autowired
	ObjectMapper json;

	@Autowired
	org.springframework.jdbc.core.JdbcTemplate jdbc;

	String run;

	Patient ada;

	String patientToken;

	String doctorToken;

	String kidneyToken;

	String otherKidneyToken;

	String nurseToken;

	String adminToken;

	String kidney;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		kidney = "Kidney " + run;
		jdbc.update(
				"INSERT INTO department (id, code, department_head, description, email, location, name, phone_number) VALUES (?, ?, 'Head', 'Kidneys', 'k@test.ilera.ng', 'Block C', ?, '0800')",
				UUID.randomUUID(), "K" + run, kidney);
		doctorToken = doctor("A", "Heart");
		kidneyToken = doctor("K", kidney);
		otherKidneyToken = doctor("L", kidney);
		nurseToken = staff(Role.NURSE);
		adminToken = admin();

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Record" + run);
		p.setEmail("ada-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Obi Kin");
		p.setEmergencyContactPhone("0803 000 0012");
		p.setEmergencyContactRelationship("Brother");
		ada = patientService.createPatient(p);
		patientToken = "Bearer " + jwt.generateToken("ada-" + run + "@test.ilera.ng", Role.PATIENT.authority());
	}

	@Test
	void newStaffChooseTheirOwnPinWithASetupCode() throws Exception {
		Map<String, Object> nurse = Map.of("firstName", "Ngozi", "lastName", "New" + run, "role", "NURSE", "unit",
				"Ward 2", "email", "ngozi-" + run + "@test.ilera.ng", "phone", "08000000099");
		call(post("/api/admin/people"), nurseToken, nurse, 403);
		call(post("/api/admin/people"), adminToken, Map.of("firstName", "No", "lastName", "Doc", "role", "DOCTOR",
				"unit", "x", "email", "x-" + run + "@test.ilera.ng", "phone", "0800"), 400);
		JsonNode added = call(post("/api/admin/people"), adminToken, nurse, 201);
		String number = added.get("setup").get("staffNumber").asString();
		String code = added.get("setup").get("code").asString();
		assertThat(added.get("person").get("joined").asBoolean()).isFalse();
		assertThat(number).startsWith("ENU-");

		// A wrong code and an unknown number get the same answer, and no PIN is set.
		Map<String, Object> wrong = Map.of("staffNumber", number, "code", "AAAA-AAAA", "pin", "482913");
		call(post("/api/auth/staff-setup"), null, wrong, 401);
		call(post("/api/auth/staff-setup"), null, Map.of("staffNumber", "ENU-0000", "code", code, "pin", "482913"),
				401);
		call(post("/api/auth/staff-login"), null, Map.of("staffNumber", number, "pin", "482913"), 401);

		call(post("/api/auth/staff-setup"), null,
				Map.of("staffNumber", number.toLowerCase(), "code", code.toLowerCase(), "pin", "482913"), 204);
		call(post("/api/auth/staff-setup"), null, Map.of("staffNumber", number, "code", code, "pin", "111111"), 401);
		call(post("/api/auth/staff-login"), null, Map.of("staffNumber", number, "pin", "482913"), 200);

		JsonNode people = call(get("/api/admin/people"), adminToken, null, 200).get("people");
		JsonNode me = null;
		for (JsonNode p : people) {
			if (number.equals(p.get("staffNumber").asString())) {
				me = p;
			}
		}
		assertThat(me).isNotNull();
		assertThat(me.get("joined").asBoolean()).isTrue();

		// Turned off: no sign-in, and no new code until turned back on.
		String id = me.get("id").asString();
		call(post("/api/admin/people/staff/" + id + "/off"), adminToken, null, 200);
		call(post("/api/auth/staff-login"), null, Map.of("staffNumber", number, "pin", "482913"), 401);
		call(post("/api/admin/people/NURSE/" + id + "/setup-code"), adminToken, null, 409);
		call(post("/api/admin/people/staff/" + id + "/on"), adminToken, null, 200);
		call(post("/api/admin/people/NURSE/" + id + "/setup-code"), adminToken, null, 200);
	}

	@Test
	void fiveWrongCodesCancelTheCode() throws Exception {
		String doctorId = jdbc.queryForObject("SELECT id::text FROM doctor WHERE last_name = ?", String.class,
				"A" + run);
		JsonNode setup = call(post("/api/admin/people/DOCTOR/" + doctorId + "/setup-code"), adminToken, null, 200);
		String number = setup.get("staffNumber").asString();
		for (int i = 0; i < 5; i++) {
			call(post("/api/auth/staff-setup"), null,
					Map.of("staffNumber", number, "code", "BBBB-BBBB", "pin", "482913"), 401);
		}
		call(post("/api/auth/staff-setup"), null,
				Map.of("staffNumber", number, "code", setup.get("code").asString(), "pin", "482913"), 401);
		// A fresh code keeps the same staff number.
		JsonNode again = call(post("/api/admin/people/DOCTOR/" + doctorId + "/setup-code"), adminToken, null, 200);
		assertThat(again.get("staffNumber").asString()).isEqualTo(number);
		call(post("/api/auth/staff-setup"), null,
				Map.of("staffNumber", number, "code", again.get("code").asString(), "pin", "482913"), 204);
	}

	@Test
	void activityLogNamesPeopleAndHidesNothingButRecords() throws Exception {
		call(get("/api/records/" + ada.getId()), nurseToken, null, 200);
		String day = LocalDate.now(com.hospitalManagement.demo.config.ClockConfig.LAGOS).toString();
		JsonNode log = call(get("/api/admin/activity?kind=RECORDS&patientId=" + ada.getId()), adminToken, null, 200);
		assertThat(log.get("lines").get(0).get("what").asString()).isEqualTo("Opened a patient record");
		assertThat(log.get("lines").get(0).get("who").asString()).isEqualTo("Test NURSE");
		assertThat(log.get("lines").get(0).get("hospitalNumber").asString()).isEqualTo(ada.getHospitalNumber());
		call(get("/api/admin/activity"), doctorToken, null, 403);

		String csv = mvc.perform(get("/api/admin/activity.csv?day=" + day).header("Authorization", adminToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(csv).startsWith("time,who,role,what").contains("Opened a patient record");

		// The admin sees accounts, not results.
		call(get("/api/patients/" + ada.getId() + "/results"), adminToken, null, 403);
	}

	@Test
	void visitsShowClashesAndTheAdminMovesOne() throws Exception {
		String day = nextWeekday();
		String doctorA = jdbc.queryForObject("SELECT id::text FROM doctor WHERE last_name = ?", String.class,
				"A" + run);
		String doctorK = jdbc.queryForObject("SELECT id::text FROM doctor WHERE last_name = ?", String.class,
				"K" + run);
		String doctorL = jdbc.queryForObject("SELECT id::text FROM doctor WHERE last_name = ?", String.class,
				"L" + run);
		// Two bookings in one slot, as an offline desk could make. The API itself refuses
		// the second.
		UUID first = UUID.randomUUID();
		UUID second = UUID.randomUUID();
		for (UUID id : List.of(first, second)) {
			jdbc.update(
					"INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id) VALUES (?, ?::date, '10:00', 'PENDING', ?::uuid, ?)",
					id, day, doctorK, ada.getId());
		}
		JsonNode rows = call(get("/api/admin/visits?day=" + day), adminToken, null, 200);
		assertThat(rows.findValues("clash").stream().filter(JsonNode::asBoolean).count()).isGreaterThanOrEqualTo(2);
		assertThat(rows.toString()).doesNotContain("\"reason\"");
		JsonNode overview = call(get("/api/admin/overview"), adminToken, null, 200);
		assertThat(overview.get("issues").findValuesAsString("kind")).contains("CLASH");

		call(post("/api/admin/appointments/" + second + "/move"), adminToken,
				Map.of("doctorId", doctorA, "date", day, "time", "10:00"), 400);
		call(post("/api/admin/appointments/" + second + "/move"), adminToken,
				Map.of("doctorId", doctorK, "date", day, "time", "10:00"), 409);
		call(post("/api/admin/appointments/" + second + "/move"), adminToken,
				Map.of("doctorId", doctorK, "date", day, "time", "18:00"), 400);
		JsonNode moved = call(post("/api/admin/appointments/" + second + "/move"), adminToken,
				Map.of("doctorId", doctorL, "date", day, "time", "10:00"), 200);
		assertThat(moved.get("clash").asBoolean()).isFalse();
		assertThat(moved.get("doctor").asString()).isEqualTo("Dr L" + run);
	}

	@Test
	void accountsShowNoRecordAndAMaskedPhone() throws Exception {
		JsonNode a = call(get("/api/admin/accounts?q=" + "Record" + run), adminToken, null, 200);
		assertThat(a.get("accounts")).hasSize(1);
		assertThat(a.get("accounts").get(0).get("phoneEnd").asString()).isEqualTo("00");
		assertThat(a.toString()).doesNotContain("08000000000").doesNotContain("Test Road");
		assertThat(call(get("/api/admin/roles"), adminToken, null, 200).size()).isGreaterThan(5);
	}

	private static String nextWeekday() {
		LocalDate d = LocalDate.now(com.hospitalManagement.demo.config.ClockConfig.LAGOS).plusDays(7);
		while (d.getDayOfWeek().getValue() > 5) {
			d = d.plusDays(1);
		}
		return d.toString();
	}

	private String doctor(String tag, String department) {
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
		d.setDepartment(department);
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
		if (token != null) {
			req.header("Authorization", token);
		}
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

}
