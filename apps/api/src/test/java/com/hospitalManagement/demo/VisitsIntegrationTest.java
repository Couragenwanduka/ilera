package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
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

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.hospitalManagement.demo.appointment.Appointment;
import com.hospitalManagement.demo.appointment.AppointmentRepository;
import com.hospitalManagement.demo.appointment.AppointmentStatus;
import com.hospitalManagement.demo.auth.StaffPinService;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.Staff;
import com.hospitalManagement.demo.staff.StaffService;

/**
 * Staff PIN sign-in, check-in, walk-ins, vitals and the doctor's day, against Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VisitsIntegrationTest {

	private static final String PASSWORD = "test-pass-1234";

	private static final String PIN = "135790";

	@Autowired
	MockMvc mvc;

	@Autowired
	PatientService patientService;

	@Autowired
	DoctorService doctorService;

	@Autowired
	StaffService staffService;

	@Autowired
	StaffPinService pins;

	@Autowired
	AppointmentRepository appointments;

	@Autowired
	JwtUtil jwt;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	ObjectMapper json;

	String run;

	Doctor doctor;

	String doctorToken;

	String nurseNumber;

	String nurseToken;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Ada");
		d.setLastName("Doc" + run);
		d.setEmail("doc-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000010");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("LIC-" + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		doctor = doctorService.createDoctor(d);
		doctorToken = "Bearer " + jwt.generateToken("doc-" + run + "@test.ilera.ng", Role.DOCTOR.authority());

		nurseNumber = "N-" + run;
		String nurseEmail = "nurse-" + run + "@test.ilera.ng";
		Staff nurse = staffService.create(new StaffService.NewStaff(nurseNumber, "Funmi", "Nurse", Role.NURSE,
				"Heart clinic", nurseEmail, "08000000011", PASSWORD));
		pins.setPin(nurseNumber, Role.NURSE, nurse.getId(), PIN);
		nurseToken = "Bearer " + jwt.generateToken(nurseEmail, Role.NURSE.authority());
	}

	private Patient patient(String first) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(first);
		p.setLastName("Test");
		p.setEmail(first.toLowerCase() + "-" + run + "@test.ilera.ng");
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

	private Appointment bookToday(Patient p, String time) {
		Appointment a = new Appointment();
		a.setPatient(p);
		a.setDoctor(doctor);
		a.setAppointmentDate(LocalDate.now(ClockConfig.LAGOS));
		a.setAppointmentTime(LocalTime.parse(time));
		a.setReason("Check-up");
		a.setStatus(AppointmentStatus.CONFIRMED);
		return appointments.save(a);
	}

	private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
		req.header("Authorization", token);
		if (body != null) {
			req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	private record PinBody(String staffNumber, String pin) {
	}

	@Test
	void staffSignInWithAPinAndFiveWrongPinsLockTheNumber() throws Exception {
		mvc.perform(post("/api/auth/staff-login").contentType(MediaType.APPLICATION_JSON)
			.content(json.writeValueAsString(new PinBody(nurseNumber.toLowerCase(), PIN))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.role").value("ROLE_NURSE"))
			.andExpect(jsonPath("$.staff.unit").value("Heart clinic"))
			.andExpect(jsonPath("$.staff.staffNumber").value(nurseNumber));

		mvc.perform(post("/api/auth/staff-login").contentType(MediaType.APPLICATION_JSON)
			.content(json.writeValueAsString(new PinBody("NOBODY-" + run, PIN))))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.error").value("That staff ID and PIN do not match."));

		for (int i = 0; i < 5; i++) {
			mvc.perform(post("/api/auth/staff-login").contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(new PinBody(nurseNumber, "000000"))))
				.andExpect(status().isUnauthorized());
		}
		// Locked now, even with the right PIN.
		mvc.perform(post("/api/auth/staff-login").contentType(MediaType.APPLICATION_JSON)
			.content(json.writeValueAsString(new PinBody(nurseNumber, PIN)))).andExpect(status().isTooManyRequests());
	}

	@Test
	void aBookedPatientIsCheckedInOnceAndAWalkInWhoMustBeSeenFirstTopsTheQueue() throws Exception {
		Patient ada = patient("Ada");
		Appointment a = bookToday(ada, "10:30");

		JsonNode desk = call(get("/api/visits/front-desk"), nurseToken, null, 200);
		assertThat(desk.findValues("appointmentId").stream().map(JsonNode::asString).toList())
			.contains(a.getId().toString());

		JsonNode first = call(post("/api/visits/check-in"), nurseToken, java.util.Map.of("appointmentId", a.getId()),
				200);
		JsonNode again = call(post("/api/visits/check-in"), nurseToken, java.util.Map.of("appointmentId", a.getId()),
				200);
		assertThat(first.get("status").asString()).isEqualTo("WAITING");
		assertThat(again.get("visitId")).isEqualTo(first.get("visitId"));

		JsonNode walkIn = call(post("/api/visits/walk-in"), nurseToken, java.util.Map.of("name",
				"Kelechi Okonkwo " + run, "phone", "0803 000 0000", "reason", "chest tight", "priority", "FIRST"), 201);
		assertThat(walkIn.get("patient").get("hospitalNumber").asString()).startsWith("PT-");

		JsonNode queue = call(get("/api/visits/queue"), nurseToken, null, 200);
		assertThat(queue.get(0).get("priority").asString()).isEqualTo("FIRST");
	}

	@Test
	void theDeskMarksAMissedBookingAndTheRemindersListUsesIt() throws Exception {
		Patient kemi = patient("Kemi");
		Appointment early = bookToday(kemi, "00:01");
		Appointment late = bookToday(patient("Late"), "23:59");

		call(post("/api/visits/appointments/" + early.getId() + "/missed"), doctorToken, null, 403);
		call(post("/api/visits/appointments/" + late.getId() + "/missed"), nurseToken, null, 409);
		JsonNode row = call(post("/api/visits/appointments/" + early.getId() + "/missed"), nurseToken, null, 200);
		assertThat(row.get("status").asString()).isEqualTo("MISSED");
		assertThat(appointments.findById(early.getId()).orElseThrow().getMissedBy()).isNotNull();

		// It leaves the doctor's list, and stays on the desk as missed.
		JsonNode day = call(get("/api/visits/doctor/today"), doctorToken, null, 200);
		for (JsonNode u : day.get("upNext")) {
			assertThat(u.get("appointmentId").asString()).isNotEqualTo(early.getId().toString());
		}
		boolean onDesk = false;
		for (JsonNode r : call(get("/api/visits/front-desk"), nurseToken, null, 200)) {
			if (early.getId().toString().equals(r.get("appointmentId").asString())) {
				onDesk = true;
				assertThat(r.get("status").asString()).isEqualTo("MISSED");
			}
		}
		assertThat(onDesk).isTrue();

		// Next week's booking for the same patient is worth a reminder call.
		Appointment next = bookToday(kemi, "10:00");
		next.setAppointmentDate(LocalDate.now(ClockConfig.LAGOS).plusDays(2));
		appointments.save(next);
		call(get("/api/forecasts/missed"), doctorToken, null, 403);
		JsonNode missed = call(get("/api/forecasts/missed"), nurseToken, null, 200);
		JsonNode mine = null;
		for (JsonNode b : missed.get("bookings")) {
			if (next.getId().toString().equals(b.get("appointmentId").asString())) {
				mine = b;
			}
		}
		assertThat(mine).isNotNull();
		assertThat(mine.get("missedBefore").asInt()).isEqualTo(1);
		assertThat(mine.get("remind").asBoolean()).isTrue();
		assertThat(missed.get("basis").asString()).contains("never a reason to treat anyone differently");

		// They came late after all: checking in puts the booking back.
		call(post("/api/visits/check-in"), nurseToken, java.util.Map.of("appointmentId", early.getId()), 200);
		Appointment back = appointments.findById(early.getId()).orElseThrow();
		assertThat(back.getStatus()).isEqualTo(AppointmentStatus.CONFIRMED);
		assertThat(back.getMissedBy()).isNull();

		// The bed forecast is for clinical staff; the stock forecast is not.
		JsonNode beds = call(get("/api/forecasts/beds"), doctorToken, null, 200);
		assertThat(beds.get("wards").get(0).get("days")).hasSize(7);
		call(get("/api/forecasts/stock"), nurseToken, null, 403);
	}

	@Test
	void vitalsAreCheckedThenSentAndTheDoctorSeesThemThroughTheirDay() throws Exception {
		Patient ada = patient("Ada");
		Appointment a = bookToday(ada, "09:00");
		String visitId = call(post("/api/visits/check-in"), nurseToken, java.util.Map.of("appointmentId", a.getId()),
				200)
			.get("visitId")
			.asString();

		call(post("/api/visits/" + visitId + "/vitals"), nurseToken, java.util.Map.of("pulse", 900, "send", true), 400);
		call(post("/api/visits/" + visitId + "/vitals"), nurseToken,
				java.util.Map.of("systolic", 80, "diastolic", 120, "send", true), 400);

		JsonNode sent = call(post("/api/visits/" + visitId + "/vitals"), nurseToken,
				java.util.Map.of("systolic", 134, "diastolic", 86, "pulse", 74, "temperature", 36.8, "spo2", 98, "note",
						"Headache this morning", "send", true),
				200);
		assertThat(sent.get("status").asString()).isEqualTo("READY");
		assertThat(sent.get("vitals").get("recordedBy").asString()).isEqualTo("Nurse Funmi");

		JsonNode day = call(get("/api/visits/doctor/today"), doctorToken, null, 200);
		assertThat(day.get("withYou").isNull()).isTrue();
		assertThat(day.get("upNext").get(0).get("visitId").asString()).isEqualTo(visitId);

		call(post("/api/visits/" + visitId + "/start"), doctorToken, null, 200);
		day = call(get("/api/visits/doctor/today"), doctorToken, null, 200);
		assertThat(day.get("withYou").get("vitals").get("systolic").asInt()).isEqualTo(134);
		assertThat(day.get("visitsLeft").asInt()).isZero();

		// NEWS2: the first reading left out breathing, oxygen and alertness, so its score
		// is a minimum.
		JsonNode first = day.get("withYou").get("vitals").get("news2");
		assertThat(first.get("complete").asBoolean()).isFalse();
		assertThat(first.get("missing")).hasSize(3);
		// A full, worrying reading scores high and shows it was lower before.
		JsonNode worse = call(post("/api/visits/" + visitId + "/vitals"), nurseToken,
				java.util.Map.of("systolic", 98, "diastolic", 60, "pulse", 118, "temperature", 38.4, "spo2", 92,
						"respRate", 26, "onOxygen", true, "consciousness", "ALERT", "send", true),
				200)
			.get("vitals");
		assertThat(worse.get("news2").get("score").asInt()).isEqualTo(12);
		assertThat(worse.get("news2").get("band").asString()).isEqualTo("HIGH");
		assertThat(worse.get("previousScore").asInt()).isZero();
		call(post("/api/visits/" + visitId + "/vitals"), nurseToken,
				java.util.Map.of("consciousness", "SLEEPY", "send", true), 400);

		call(post("/api/visits/" + visitId + "/finish"), doctorToken, null, 200);
		assertThat(appointments.findById(a.getId()).orElseThrow().getStatus()).isEqualTo(AppointmentStatus.COMPLETED);

		// The audit log knows which patient each visit request was about.
		Integer rows = jdbc.queryForObject(
				"SELECT count(*) FROM audit_event WHERE patient_id = ? AND path LIKE '/api/visits/%'", Integer.class,
				ada.getId());
		assertThat(rows).isGreaterThanOrEqualTo(4);
	}

	@Test
	void patientsAndPharmacistsCannotSeeTheClinicFloorAndNursesCannotStartVisits() throws Exception {
		Patient ada = patient("Ada");
		String patientToken = "Bearer " + jwt.generateToken("ada-" + run + "@test.ilera.ng", Role.PATIENT.authority());
		call(get("/api/visits/queue"), patientToken, null, 403);

		String pharmacistEmail = "pharm-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff("P-" + run, "Sani", "Pharm", Role.PHARMACIST, "Pharmacy",
				pharmacistEmail, "08000000012", PASSWORD));
		call(get("/api/visits/front-desk"), "Bearer " + jwt.generateToken(pharmacistEmail, Role.PHARMACIST.authority()),
				null, 403);

		Appointment a = bookToday(ada, "12:00");
		String visitId = call(post("/api/visits/check-in"), nurseToken, java.util.Map.of("appointmentId", a.getId()),
				200)
			.get("visitId")
			.asString();
		call(post("/api/visits/" + visitId + "/start"), nurseToken, null, 403);
	}

}
