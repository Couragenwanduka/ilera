package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
 * On the visit day the patient says they are coming; the doctor sees it. No location is
 * kept.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OnTheWayIntegrationTest {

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
	JdbcTemplate jdbc;

	@Autowired
	JwtUtil jwt;

	@Autowired
	ObjectMapper json;

	@Autowired
	com.hospitalManagement.demo.visits.OnTheWayService onTheWay;

	private final String run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

	private Patient patient(String tag) {
		PatientDTO p = new PatientDTO();
		p.setFirstName("Pat");
		p.setLastName(tag + run);
		p.setEmail("otw-" + tag + "-" + run + "@test.ilera.ng");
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
		d.setLastName("Otw" + run);
		d.setEmail("otw-doc-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000010");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("LIC-OTW" + run);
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

	@Test
	void patientSaysTheyAreComingAndTheDoctorSeesIt() throws Exception {
		UUID doctorId = doctor();
		String doctorToken = token("otw-doc-" + run + "@test.ilera.ng", Role.DOCTOR);
		Patient ada = patient("A");
		String adaToken = token("otw-A-" + run + "@test.ilera.ng", Role.PATIENT);
		patient("B");
		String bolaToken = token("otw-B-" + run + "@test.ilera.ng", Role.PATIENT);
		LocalDate today = LocalDate.now(ClockConfig.LAGOS);
		// Midnight, so the patient is always late by the time they reply.
		UUID appt = jdbc.queryForObject(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), ?, '00:00', 'CONFIRMED', ?, ?, now()) RETURNING id
						""",
				UUID.class, today, doctorId, ada.getId());
		jdbc.update(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), ?, '10:00', 'CONFIRMED', ?, ?, now())
						""",
				today.plusDays(1), doctorId, ada.getId());

		JsonNode mine = call(get("/api/me/on-the-way"), adaToken, null, 200);
		assertThat(mine).hasSize(1);
		assertThat(mine.get(0).get("reply").isNull()).isTrue();

		call(post("/api/me/on-the-way/" + appt), adaToken, Map.of("status", "ON_WAY"), 400);
		call(post("/api/me/on-the-way/" + appt), bolaToken, Map.of("status", "LATE", "minutesAway", 30), 404);
		JsonNode said = call(post("/api/me/on-the-way/" + appt), adaToken, Map.of("status", "LATE", "minutesAway", 30),
				200);
		assertThat(said.get("reply").asString()).isEqualTo("LATE");
		assertThat(said.get("minutesAway").asInt()).isEqualTo(30);

		JsonNode coming = call(get("/api/visits/on-the-way"), doctorToken, null, 200);
		assertThat(coming).hasSize(1);
		JsonNode row = coming.get(0);
		assertThat(row.get("reply").asString()).isEqualTo("LATE");
		assertThat(row.get("lateBy").asInt()).isPositive();
		assertThat(row.get("arrived").asBoolean()).isFalse();
		// Nothing about where the patient is.
		assertThat(row.has("latitude")).isFalse();
		assertThat(row.has("locationText")).isFalse();

		call(post("/api/me/on-the-way/" + appt), adaToken, Map.of("status", "CANT"), 200);
		assertThat(call(get("/api/visits/on-the-way"), doctorToken, null, 200).get(0).get("minutesAway").isNull())
			.isTrue();

		String nurseEmail = "otw-nurse-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff("NO-" + run, "Test", "Nurse", Role.NURSE, "Unit", nurseEmail,
				"08000000011", PASSWORD));
		JsonNode nurseView = call(get("/api/visits/on-the-way"), token(nurseEmail, Role.NURSE), null, 200);
		JsonNode mineForNurse = null;
		for (JsonNode n : nurseView) {
			if (n.get("appointmentId").asString().equals(appt.toString())) {
				mineForNurse = n;
			}
		}
		assertThat(mineForNurse).isNotNull();
		assertThat(mineForNurse.get("doctor").asString()).isEqualTo("Dr Doc Otw" + run);
		call(get("/api/me/on-the-way"), doctorToken, null, 403);
		String adminEmail = "otw-pharm-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff("PO-" + run, "Test", "Pharm", Role.PHARMACIST, "Unit", adminEmail,
				"08000000012", PASSWORD));
		call(get("/api/visits/on-the-way"), token(adminEmail, Role.PHARMACIST), null, 403);

		// Once checked in, it leaves the patient's list and the doctor sees them as here.
		jdbc.update("""
				INSERT INTO visit (id, patient_id, appointment_id, doctor_id, kind, priority, status, checked_in_by)
				VALUES (gen_random_uuid(), ?, ?, ?, 'BOOKED', 'ROUTINE', 'WAITING', ?)
				""", ada.getId(), appt, doctorId, doctorId);
		assertThat(call(get("/api/me/on-the-way"), adaToken, null, 200)).isEmpty();
		JsonNode here = call(get("/api/visits/on-the-way"), doctorToken, null, 200).get(0);
		assertThat(here.get("arrived").asBoolean()).isTrue();
		assertThat(here.get("reply").isNull()).isTrue();

		// What was said about an earlier day is forgotten.
		UUID old = jdbc.queryForObject(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), ?, '09:00', 'CONFIRMED', ?, ?, now()) RETURNING id
						""",
				UUID.class, today.minusDays(1), doctorId, ada.getId());
		jdbc.update(
				"INSERT INTO visit_day_reply (appointment_id, status, minutes_away, updated_at) VALUES (?, 'ON_WAY', 10, now())",
				old);
		onTheWay.forgetEarlierDays();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM visit_day_reply WHERE appointment_id = ?", Integer.class,
				old))
			.isZero();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM visit_day_reply WHERE appointment_id = ?", Integer.class,
				appt))
			.isOne();
	}

}
