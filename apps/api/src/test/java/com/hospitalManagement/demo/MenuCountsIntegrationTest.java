package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;
import com.hospitalManagement.demo.config.ClockConfig;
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

/**
 * The staff menu counts what waits on each screen, for the signed-in person's role only.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MenuCountsIntegrationTest {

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

	private final String run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

	private Patient patient(String tag) {
		PatientDTO p = new PatientDTO();
		p.setFirstName("Pat");
		p.setLastName(tag + run);
		p.setEmail("menu-" + tag + "-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		return patientService.createPatient(p);
	}

	private String token(String email, Role role) {
		return "Bearer " + jwt.generateToken(email, role.authority());
	}

	private UUID doctor() {
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Doc");
		d.setLastName("Menu" + run);
		d.setEmail("menu-doc-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000010");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("LIC-MENU" + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		return doctorService.createDoctor(d).getId();
	}

	private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
		req.header("Authorization", token);
		if (body != null) {
			req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	private String staff(String tag, Role role) {
		String email = "menu-" + tag + "-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff(tag.toUpperCase() + "-" + run, "Test", tag, role, "Unit", email,
				"08000000011", PASSWORD));
		return token(email, role);
	}

	private String admin() {
		AdminDTO a = new AdminDTO();
		a.setFirstName("Menu");
		a.setLastName("Admin" + run);
		a.setEmail("menu-admin-" + run + "@test.ilera.ng");
		a.setPhoneNumber("08000000020");
		a.setPassword(PASSWORD);
		adminService.createAdmin(a);
		return token(a.getEmail(), Role.ADMIN);
	}

	private int n(JsonNode out, String path) {
		return out.get("counts").get(path).asInt();
	}

	@Test
	void eachRoleGetsItsOwnCounts() throws Exception {
		UUID doctorId = doctor();
		String doctorToken = token("menu-doc-" + run + "@test.ilera.ng", Role.DOCTOR);
		Patient ada = patient("A");

		JsonNode before = call(get("/api/menu-counts"), doctorToken, null, 200);
		assertThat(n(before, "/emergency")).isZero();
		assertThat(before.get("hospital").isNull()).isTrue();
		jdbc.update("""
				INSERT INTO emergency_page (id, doctor_id, place, summary, paged_by, paged_at)
				VALUES (gen_random_uuid(), ?, 'Bay 1', 'Test page', ?, now())
				""", doctorId, doctorId);
		assertThat(n(call(get("/api/menu-counts"), doctorToken, null, 200), "/emergency")).isOne();

		String nurseToken = staff("nurse", Role.NURSE);
		int checkIn = n(call(get("/api/menu-counts"), nurseToken, null, 200), "/nurse/check-in");
		UUID appt = jdbc.queryForObject(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), ?, '23:00', 'CONFIRMED', ?, ?, now()) RETURNING id
						""",
				UUID.class, LocalDate.now(ClockConfig.LAGOS), doctorId, ada.getId());
		JsonNode nurse = call(get("/api/menu-counts"), nurseToken, null, 200);
		assertThat(n(nurse, "/nurse/check-in")).isEqualTo(checkIn + 1);
		int vitals = n(nurse, "/nurse/vitals");
		jdbc.update("""
				INSERT INTO visit (id, patient_id, appointment_id, doctor_id, kind, priority, status, checked_in_by)
				VALUES (gen_random_uuid(), ?, ?, ?, 'BOOKED', 'ROUTINE', 'WAITING', ?)
				""", ada.getId(), appt, doctorId, doctorId);
		nurse = call(get("/api/menu-counts"), nurseToken, null, 200);
		assertThat(n(nurse, "/nurse/check-in")).isEqualTo(checkIn);
		assertThat(n(nurse, "/nurse/vitals")).isEqualTo(vitals + 1);
		assertThat(nurse.get("counts").has("/emergency")).isFalse();

		String pharmToken = staff("pharm", Role.PHARMACIST);
		JsonNode pharmacy = call(get("/api/menu-counts"), pharmToken, null, 200);
		assertThat(pharmacy.get("counts").has("/pharmacy/stock")).isTrue();
		assertThat(pharmacy.get("counts").has("/nurse/vitals")).isFalse();

		Map<String, Object> hours = Map.of("place", "Ground floor window", "opens", "00:00", "closes", "23:59",
				"nightCover", "Ward 2 cupboard");
		call(put("/api/pharmacy/window"), nurseToken, hours, 403);
		call(put("/api/pharmacy/window"), pharmToken, Map.of("place", "Window", "opens", "08:00", "closes", "08:00"),
				400);
		call(put("/api/pharmacy/window"), pharmToken, Map.of("place", "Window", "opens", "8am", "closes", "18:00"),
				400);
		call(put("/api/pharmacy/window"), pharmToken, hours, 200);
		JsonNode window = call(get("/api/menu-counts"), pharmToken, null, 200).get("window");
		assertThat(window.get("place").asString()).isEqualTo("Ground floor window");
		assertThat(window.get("closes").asString()).isEqualTo("23:59");
		assertThat(window.get("open").asBoolean()).isTrue();
		assertThat(call(get("/api/menu-counts"), nurseToken, null, 200).get("window").isNull()).isTrue();

		JsonNode admin = call(get("/api/menu-counts"), admin(), null, 200);
		assertThat(admin.get("counts").has("/admin/fleet")).isTrue();
		assertThat(admin.get("hospital").get("staff").asInt()).isPositive();

		JsonNode lab = call(get("/api/menu-counts"), staff("lab", Role.LAB), null, 200);
		assertThat(lab.get("counts").has("/lab")).isTrue();

		call(get("/api/menu-counts"), token("menu-A-" + run + "@test.ilera.ng", Role.PATIENT), null, 403);
	}

}
