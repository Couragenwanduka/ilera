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

/** The patient record, visit notes, referrals and the doctor's week, against Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecordsIntegrationTest {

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

	/** A walk-in seen by the heart doctor, with a note, then finished. */
	@Test
	void visitNoteLocksAndThePatientReadsOnlyThePlainWords() throws Exception {
		String visitId = withDoctor();
		Map<String, Object> draft = Map.of("notes", "BP above target.", "diagnosis", "High blood pressure",
				"plainWords", "Your blood pressure is a little high.", "followUp", "WEEKS_4");

		call(put("/api/visits/" + visitId + "/note"), nurseToken, draft, 403);
		call(put("/api/visits/" + visitId + "/note"), kidneyToken, draft, 409);
		JsonNode saved = call(put("/api/visits/" + visitId + "/note"), doctorToken, draft, 200);
		assertThat(saved.get("locked").asBoolean()).isFalse();
		assertThat(call(get("/api/visits/" + visitId + "/note"), nurseToken, null, 200).get("diagnosis").asString())
			.isEqualTo("High blood pressure");

		// Nothing for the patient until the visit is finished.
		assertThat(call(get("/api/patients/" + ada.getId() + "/visit-notes"), patientToken, null, 200)).isEmpty();
		call(post("/api/visits/" + visitId + "/finish"), doctorToken, null, 200);
		call(put("/api/visits/" + visitId + "/note"), doctorToken, draft, 409);
		assertThat(call(get("/api/visits/" + visitId + "/note"), doctorToken, null, 200).get("locked").asBoolean())
			.isTrue();

		JsonNode mine = call(get("/api/patients/" + ada.getId() + "/visit-notes"), patientToken, null, 200);
		assertThat(mine).hasSize(1);
		assertThat(mine.get(0).get("plainWords").asString()).isEqualTo("Your blood pressure is a little high.");
		assertThat(mine.get(0).has("notes")).isFalse();
		assertThat(mine.get(0).has("diagnosis")).isFalse();
		// A walk-in has no booking to link the note to.
		assertThat(mine.get(0).get("appointmentId").isNull()).isTrue();
		call(get("/api/patients/" + ada.getId() + "/visit-notes"), adminToken, null, 403);

		// The record shows the visit with its diagnosis, the masked next of kin, and the
		// doctor's list has her.
		JsonNode record = call(get("/api/records/" + ada.getId()), nurseToken, null, 200);
		assertThat(record.get("visits").get(0).get("diagnosis").asString()).isEqualTo("High blood pressure");
		assertThat(record.get("nextOfKin").get("phoneEnd").asString()).isEqualTo("12");
		assertThat(record.toString()).doesNotContain("0803");
		call(get("/api/records/" + ada.getId()), adminToken, null, 403);
		call(get("/api/records/" + ada.getId()), patientToken, null, 403);
		JsonNode list = call(get("/api/records/mine"), doctorToken, null, 200);
		assertThat(list.findValuesAsString("hospitalNumber")).contains(ada.getHospitalNumber());
		call(get("/api/records/mine"), nurseToken, null, 403);
	}

	@Test
	void allergiesAreAddedOnceAndShowEverywhere() throws Exception {
		call(post("/api/records/" + ada.getId() + "/allergies"), nurseToken,
				Map.of("substance", "Penicillin", "reaction", "Rash"), 201);
		call(post("/api/records/" + ada.getId() + "/allergies"), doctorToken, Map.of("substance", "penicillin"), 409);
		call(post("/api/records/" + ada.getId() + "/allergies"), adminToken, Map.of("substance", "Latex"), 403);
		JsonNode record = call(get("/api/records/" + ada.getId()), doctorToken, null, 200);
		assertThat(record.get("patient").get("allergies").get(0).asString()).isEqualTo("Penicillin");
		assertThat(record.get("allergies").get(0).get("reaction").asString()).isEqualTo("Rash");
	}

	@Test
	void referralGoesFromSentToSeen() throws Exception {
		Map<String, Object> send = Map.of("patientId", ada.getId(), "department", kidney.toLowerCase(), "reason",
				"Kidney function going down", "urgent", true);
		call(post("/api/referrals"), doctorToken,
				Map.of("patientId", ada.getId(), "department", "Nowhere", "reason", "x", "urgent", false), 400);
		String id = call(post("/api/referrals"), doctorToken, send, 201).get("id").asString();
		call(post("/api/referrals"), doctorToken, send, 409);
		call(post("/api/referrals"), nurseToken, send, 403);

		// Only the kidney clinic answers it, and only once.
		call(post("/api/referrals/" + id + "/accept"), doctorToken, null, 403);
		JsonNode incoming = call(get("/api/referrals"), otherKidneyToken, null, 200).get("incoming");
		assertThat(incoming.findValuesAsString("id")).contains(id);
		call(post("/api/referrals/" + id + "/accept"), kidneyToken, null, 200);
		call(post("/api/referrals/" + id + "/decline"), otherKidneyToken, Map.of("reason", "Full"), 409);
		call(post("/api/referrals/" + id + "/book"), otherKidneyToken, Map.of("date", nextWeekday(), "time", "10:00"),
				403);

		JsonNode booked = call(post("/api/referrals/" + id + "/book"), kidneyToken,
				Map.of("date", nextWeekday(), "time", "10:00"), 200);
		assertThat(booked.get("status").asString()).isEqualTo("BOOKED");
		assertThat(booked.get("appointmentId").isNull()).isFalse();
		call(post("/api/referrals/" + id + "/cancel"), doctorToken, null, 409);

		JsonNode seen = call(post("/api/referrals/" + id + "/letter"), kidneyToken,
				Map.of("text", "Seen. Plan in the record."), 200);
		assertThat(seen.get("status").asString()).isEqualTo("SEEN");
		JsonNode sent = call(get("/api/referrals"), doctorToken, null, 200).get("sent");
		assertThat(sent.get(0).get("letter").asString()).isEqualTo("Seen. Plan in the record.");
	}

	@Test
	void timeOffBlocksBookingAndShowsInTheWeek() throws Exception {
		String day = nextWeekday();
		String doctorId = jdbc.queryForObject("SELECT id::text FROM doctor WHERE last_name = ?", String.class,
				"A" + run);
		call(post("/api/schedule/time-off"), doctorToken,
				Map.of("day", day, "starts", "14:00", "ends", "16:00", "reason", "Study"), 201);
		call(post("/api/schedule/time-off"), doctorToken,
				Map.of("day", day, "starts", "15:00", "ends", "17:00", "reason", "Again"), 409);
		call(post("/api/schedule/time-off"), doctorToken,
				Map.of("day", day, "starts", "16:00", "ends", "15:00", "reason", "Back"), 400);
		call(post("/api/schedule/time-off"), nurseToken,
				Map.of("day", day, "starts", "09:00", "ends", "10:00", "reason", "No"), 403);

		JsonNode booked = call(get("/api/appointments/doctor/" + doctorId + "/booked?from=" + day + "&to=" + day),
				patientToken, null, 200);
		assertThat(booked.findValuesAsString("time")).contains("14:00:00", "15:30:00").doesNotContain("16:00:00");
		Map<String, Object> appt = Map.of("patientId", ada.getId(), "doctorId", doctorId, "appointmentDate", day,
				"appointmentTime", "14:30", "reason", "Check");
		call(post("/api/appointments"), patientToken, appt, 400);

		JsonNode week = call(get("/api/schedule/week?day=" + day), doctorToken, null, 200);
		assertThat(week.get("timeOff")).hasSize(1);
		String offId = week.get("timeOff").get(0).get("id").asString();
		call(delete("/api/schedule/time-off/" + offId), doctorToken, null, 204);
		call(post("/api/appointments"), patientToken, appt, 201);
		assertThat(call(get("/api/schedule/week?day=" + day), doctorToken, null, 200).get("bookings")).hasSize(1);
	}

	private String withDoctor() throws Exception {
		JsonNode walkIn = call(post("/api/visits/walk-in"), nurseToken,
				Map.of("name", "Walk " + run, "reason", "Headache", "priority", "ROUTINE"), 201);
		String visitId = walkIn.get("visitId").asString();
		// Point the walk-in at Ada so the note lands on her record.
		jdbc.update("UPDATE visit SET patient_id = ? WHERE id = ?::uuid", ada.getId(), visitId);
		call(post("/api/visits/" + visitId + "/start"), doctorToken, null, 200);
		return visitId;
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

}
