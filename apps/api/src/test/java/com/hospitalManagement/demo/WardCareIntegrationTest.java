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

/** Ward care: obs, medicine orders and rounds, handover, tasks and the nurse's shift. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WardCareIntegrationTest {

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

	String wardId;

	String admissionId;

	String medicineId;

	/** A ward and bed of this test's own, and Ada in the bed. */
	private void admit() throws Exception {
		wardId = UUID.randomUUID().toString();
		String bedId = UUID.randomUUID().toString();
		jdbc.update("INSERT INTO ward (id, code, name, position) VALUES (?::uuid, ?, ?, 99)", wardId, "T" + run,
				"Test ward " + run);
		jdbc.update("INSERT INTO bed (id, ward_id, label, position) VALUES (?::uuid, ?::uuid, 'Bed 1', 1)", bedId,
				wardId);
		medicineId = UUID.randomUUID().toString();
		jdbc.update(
				"INSERT INTO medicine (id, name, strength, form, shelf, in_stock, reorder_level, allergy_group) VALUES (?::uuid, ?, '40 mg', 'tablets', 'T1', 0, 0, ?)",
				medicineId, "Wardamol " + run, "group-" + run);
		admissionId = call(post("/api/admissions"), doctorToken,
				Map.of("patientId", ada.getId(), "wardId", wardId, "reason", "Fluid on the lungs"), 201)
			.get("id")
			.asString();
		call(post("/api/admissions/" + admissionId + "/bed"), adminToken, Map.of("bedId", bedId), 200);
	}

	@Test
	void obsAreScoredAndStayOutOfTheModels() throws Exception {
		admit();
		Map<String, Object> obs = Map.of("respRate", 24, "spo2", 93, "onOxygen", false, "systolic", 100, "diastolic",
				70, "pulse", 112, "temperature", 38.4, "consciousness", "ALERT", "send", true);
		call(post("/api/admissions/" + admissionId + "/obs"), adminToken, obs, 403);
		JsonNode saved = call(post("/api/admissions/" + admissionId + "/obs"), nurseToken, obs, 201);
		assertThat(saved.get("news2").get("score").asInt()).isGreaterThanOrEqualTo(5);
		assertThat(call(get("/api/admissions/" + admissionId + "/obs"), doctorToken, null, 200)).hasSize(1);
		Integer logged = jdbc.queryForObject("SELECT count(*) FROM prediction WHERE subject_id = ?::uuid",
				Integer.class, saved.get("id").asString());
		assertThat(logged).isZero();
		// It shows on the record too.
		assertThat(call(get("/api/records/" + ada.getId()), doctorToken, null, 200).get("vitals")).hasSize(1);
	}

	@Test
	void aRoundRecordsEachDoseOnceAndNeedsTheWristband() throws Exception {
		admit();
		Map<String, Object> order = Map.of("medicineId", medicineId, "dose", "40 mg", "route", "by mouth", "times",
				List.of("18:00", "08:00"), "why", "fluid", "checkFirst", "Pulse over 100: ask the doctor");
		call(post("/api/admissions/" + admissionId + "/meds"), nurseToken, order, 403);
		JsonNode made = call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, order, 201);
		String orderId = made.get("id").asString();
		assertThat(made.get("times").get(0).asString()).isEqualTo("08:00");
		call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, order, 409);

		JsonNode round = call(get("/api/wards/" + wardId + "/round?time=08:00"), nurseToken, null, 200);
		assertThat(round.get("due").asInt()).isEqualTo(1);
		assertThat(round.get("patients").get(0).get("doses").get(0).get("checkFirst").asString()).contains("Pulse");
		call(get("/api/wards/" + wardId + "/round"), adminToken, null, 403);

		String doses = "/api/ward-meds/" + orderId + "/doses";
		call(post(doses), doctorToken, Map.of("time", "08:00", "status", "GIVEN", "bandChecked", true), 403);
		call(post(doses), nurseToken, Map.of("time", "08:00", "status", "GIVEN", "bandChecked", false), 400);
		call(post(doses), nurseToken, Map.of("time", "12:00", "status", "GIVEN", "bandChecked", true), 400);
		call(post(doses), nurseToken, Map.of("time", "18:00", "status", "HELD", "bandChecked", true), 400);
		call(post(doses), nurseToken, Map.of("time", "08:00", "status", "GIVEN", "bandChecked", true), 201);
		call(post(doses), nurseToken, Map.of("time", "08:00", "status", "GIVEN", "bandChecked", true), 409);
		call(post(doses), nurseToken,
				Map.of("time", "18:00", "status", "HELD", "reason", "Pulse 112, asked Dr", "bandChecked", true), 201);
		JsonNode after = call(get("/api/wards/" + wardId + "/round?time=08:00"), nurseToken, null, 200);
		assertThat(after.get("done").asInt()).isEqualTo(1);
		assertThat(after.get("patients").get(0).get("doses").get(0).get("doneBy").asString()).isEqualTo("Nurse Test");

		call(post("/api/ward-meds/" + orderId + "/stop"), doctorToken, null, 200);
		call(post("/api/ward-meds/" + orderId + "/stop"), doctorToken, null, 409);
		assertThat(call(get("/api/wards/" + wardId + "/round"), nurseToken, null, 200).get("patients")).isEmpty();
	}

	@Test
	void aWardOrderThatClashesWithAnAllergyIsRefusedAndLogged() throws Exception {
		admit();
		jdbc.update("INSERT INTO patient_allergy (id, patient_id, substance, recorded_by) VALUES (?, ?, ?, ?)",
				UUID.randomUUID(), ada.getId(), "group-" + run, ada.getId());
		call(post("/api/admissions/" + admissionId + "/meds"), doctorToken,
				Map.of("medicineId", medicineId, "dose", "40 mg", "route", "by mouth", "times", List.of("08:00")), 409);
		Integer held = jdbc.queryForObject("SELECT count(*) FROM prescription_hold WHERE patient_id = ?", Integer.class,
				ada.getId());
		assertThat(held).isEqualTo(1);
	}

	private int nurseCount(String path) throws Exception {
		return call(get("/api/menu-counts"), nurseToken, null, 200).get("counts").get(path).asInt();
	}

	@Test
	void theNurseMenuCountsDosesOwedAndPatientsWithNoHandoverNote() throws Exception {
		admit();
		int handover = nurseCount("/nurse/handover");
		call(put("/api/admissions/" + admissionId + "/handover"), nurseToken, Map.of("about", "Settled"), 200);
		assertThat(nurseCount("/nurse/handover")).isEqualTo(handover - 1);

		int owed = nurseCount("/nurse/medicines");
		String orderId = call(post("/api/admissions/" + admissionId + "/meds"), doctorToken,
				Map.of("medicineId", medicineId, "dose", "40 mg", "route", "by mouth", "times", List.of("00:00")), 201)
			.get("id")
			.asString();
		// Ordered just now: today's 00:00 had passed already, so it is not owed.
		assertThat(nurseCount("/nurse/medicines")).isEqualTo(owed);
		jdbc.update("UPDATE ward_med_order SET ordered_at = now() - interval '2 days' WHERE id = ?::uuid", orderId);
		assertThat(nurseCount("/nurse/medicines")).isEqualTo(owed + 1);
		call(post("/api/ward-meds/" + orderId + "/doses"), nurseToken,
				Map.of("time", "00:00", "status", "GIVEN", "bandChecked", true), 201);
		assertThat(nurseCount("/nurse/medicines")).isEqualTo(owed);
	}

	@Test
	void obsFallDueAtTheChosenFrequencyAndKeepANoteAndWeight() throws Exception {
		admit();
		String every = "/api/admissions/" + admissionId + "/obs-every";
		call(put(every), adminToken, Map.of("everyHours", 4), 403);
		call(put(every), nurseToken, Map.of("everyHours", 3), 400);
		int overdue = nurseCount("/nurse/obs");
		call(put(every), nurseToken, Map.of("everyHours", 1), 200);
		JsonNode me = call(get("/api/wards/" + wardId + "/handover"), nurseToken, null, 200).get(0);
		assertThat(me.get("obsEveryHours").asInt()).isEqualTo(1);
		assertThat(me.get("obsEverySetBy").asString()).isEqualTo("Nurse Test");
		assertThat(me.get("obsDueAt").isNull()).isFalse();
		// No obs yet, so they were due an hour after admission.
		jdbc.update("UPDATE admission SET admitted_at = now() - interval '3 hours' WHERE id = ?::uuid", admissionId);
		assertThat(nurseCount("/nurse/obs")).isEqualTo(overdue + 1);

		Map<String, Object> obs = new java.util.HashMap<>(
				Map.of("respRate", 16, "spo2", 97, "onOxygen", false, "systolic", 124, "diastolic", 78, "pulse", 80,
						"temperature", 36.8, "consciousness", "ALERT", "send", true));
		obs.put("weightKg", 71.5);
		obs.put("note", "Ate breakfast");
		call(post("/api/admissions/" + admissionId + "/obs"), nurseToken, obs, 201);
		assertThat(nurseCount("/nurse/obs")).isEqualTo(overdue);
		JsonNode last = call(get("/api/admissions/" + admissionId + "/obs"), nurseToken, null, 200).get(0);
		assertThat(last.get("weightKg").asDouble()).isEqualTo(71.5);
		assertThat(last.get("note").asString()).isEqualTo("Ate breakfast");

		call(put(every), doctorToken, java.util.Collections.singletonMap("everyHours", null), 200);
		assertThat(call(get("/api/wards/" + wardId + "/handover"), nurseToken, null, 200).get(0)
			.get("obsEveryHours")
			.isNull()).isTrue();
	}

	@Test
	void handoverNotesAndTasksCarryToTheNextShift() throws Exception {
		admit();
		call(put("/api/admissions/" + admissionId + "/handover"), nurseToken, Map.of(), 400);
		call(put("/api/admissions/" + admissionId + "/handover"), nurseToken,
				Map.of("about", "Day 3, on fluid tablets", "watch", "Pulse over 100: call the doctor on call"), 200);
		JsonNode notes = call(get("/api/wards/" + wardId + "/handover"), nurseToken, null, 200);
		assertThat(notes.get(0).get("watch").asString()).startsWith("Pulse over 100");
		assertThat(notes.get(0).get("writtenBy").asString()).isEqualTo("Nurse Test");

		String task = call(post("/api/tasks"), nurseToken,
				Map.of("what", "Change dressing " + run, "wardId", wardId, "patientId", ada.getId()), 201)
			.get("id")
			.asString();
		call(post("/api/tasks"), adminToken, Map.of("what", "x"), 403);
		call(post("/api/tasks/" + task + "/done"), nurseToken, null, 200);
		JsonNode list = call(get("/api/tasks?wardId=" + wardId), doctorToken, null, 200);
		assertThat(list.get(0).get("doneAt").isNull()).isFalse();
		call(post("/api/tasks/" + task + "/reopen"), nurseToken, null, 200);

		JsonNode shift = call(get("/api/nurse/shift"), nurseToken, null, 200);
		assertThat(shift.get("openTasks").asInt()).isGreaterThanOrEqualTo(1);
		assertThat(shift.get("wards").findValuesAsString("name")).contains("Test ward " + run);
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

	@Test
	void anAsNeededMedicineKeepsToTheDoctorsGapAndDailyMost() throws Exception {
		admit();
		Map<String, Object> prn = new java.util.HashMap<>(Map.of("medicineId", medicineId, "dose", "1 g", "route",
				"by mouth", "prn", true, "prnEveryHours", 4, "prnMaxADay", 2, "why", "Pain"));
		Map<String, Object> noLimits = new java.util.HashMap<>(prn);
		noLimits.remove("prnMaxADay");
		call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, noLimits, 400);
		Map<String, Object> withTimes = new java.util.HashMap<>(prn);
		withTimes.put("times", List.of("08:00"));
		call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, withTimes, 400);
		String orderId = call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, prn, 201).get("id")
			.asString();

		// It is not on the round; it is on the ward's as-needed list.
		assertThat(call(get("/api/wards/" + wardId + "/round"), nurseToken, null, 200).get("patients")).isEmpty();
		JsonNode line = call(get("/api/wards/" + wardId + "/prn"), nurseToken, null, 200).get(0);
		assertThat(line.get("everyHours").asInt()).isEqualTo(4);
		assertThat(line.get("nextFrom").isNull()).isTrue();

		String give = "/api/ward-meds/" + orderId + "/prn-doses";
		call(post(give), doctorToken, Map.of("reason", "Pain 6/10", "bandChecked", true), 403);
		call(post(give), nurseToken, Map.of("reason", "Pain 6/10", "bandChecked", false), 400);
		call(post(give), nurseToken, Map.of("reason", " ", "bandChecked", true), 400);
		call(post("/api/ward-meds/" + orderId + "/doses"), nurseToken,
				Map.of("time", "08:00", "status", "GIVEN", "bandChecked", true), 400);
		line = call(post(give), nurseToken, Map.of("reason", "Pain 6/10", "bandChecked", true), 201);
		assertThat(line.get("givenLast24h").asInt()).isEqualTo(1);
		assertThat(line.get("nextFrom").isNull()).isFalse();
		// Too soon after the last one.
		assertThat(call(post(give), nurseToken, Map.of("reason", "Pain again", "bandChecked", true), 409).get("error")
			.asString()).contains("Ask the doctor");
		// Five hours later it may go again; then the 24-hour most is reached.
		jdbc.update(
				"UPDATE ward_dose SET done_at = done_at - interval '5 hours', due_at = due_at - interval '5 hours' WHERE order_id = ?::uuid",
				orderId);
		call(post(give), nurseToken, Map.of("reason", "Pain 5/10", "bandChecked", true), 201);
		jdbc.update(
				"UPDATE ward_dose SET done_at = done_at - interval '5 hours', due_at = due_at - interval '5 hours' WHERE order_id = ?::uuid",
				orderId);
		assertThat(call(post(give), nurseToken, Map.of("reason", "Pain 7/10", "bandChecked", true), 409).get("error")
			.asString()).contains("the most the doctor's order allows");
	}

	@Test
	void thePharmacyFillsTheWardCupboardAndDosesTakeFromIt() throws Exception {
		admit();
		String pharmacist = staff(Role.PHARMACIST);
		jdbc.update("UPDATE medicine SET in_stock = 30 WHERE id = ?::uuid", medicineId);
		String cupboard = "/api/wards/" + wardId + "/cupboard";
		call(post(cupboard + "/issue"), nurseToken, Map.of("medicineId", medicineId, "quantity", 10), 403);
		call(post(cupboard + "/issue"), pharmacist, Map.of("medicineId", medicineId, "quantity", 31), 409);
		JsonNode lines = call(post(cupboard + "/issue"), pharmacist, Map.of("medicineId", medicineId, "quantity", 10),
				200);
		assertThat(lines.get(0).get("onHand").asInt()).isEqualTo(10);
		assertThat(jdbc.queryForObject("SELECT in_stock FROM medicine WHERE id = ?::uuid", Integer.class, medicineId))
			.isEqualTo(20);

		Map<String, Object> twoTablets = Map.of("medicineId", medicineId, "dose", "80 mg", "route", "by mouth", "times",
				List.of("00:00"), "unitsPerDose", 2);
		String orderId = call(post("/api/admissions/" + admissionId + "/meds"), doctorToken, twoTablets, 201).get("id")
			.asString();
		call(post("/api/ward-meds/" + orderId + "/doses"), nurseToken,
				Map.of("time", "00:00", "status", "GIVEN", "bandChecked", true), 201);
		lines = call(get(cupboard), nurseToken, null, 200);
		assertThat(lines.get(0).get("onHand").asInt()).isEqualTo(8);
		assertThat(lines.get(0).get("givenLast7Days").asInt()).isEqualTo(2);

		// The nurse counts 7: one is missing, and the count says so.
		call(put(cupboard + "/" + medicineId + "/count"), adminToken, Map.of("count", 7), 403);
		lines = call(put(cupboard + "/" + medicineId + "/count"), nurseToken, Map.of("count", 7, "note", "One dropped"),
				200);
		assertThat(lines.get(0).get("onHand").asInt()).isEqualTo(7);
		assertThat(lines.get(0).get("countedBy").asString()).isEqualTo("Nurse Test");
		JsonNode moves = call(get(cupboard + "/" + medicineId + "/moves"), pharmacist, null, 200);
		assertThat(moves.findValuesAsString("reason")).containsExactly("COUNTED", "GIVEN", "ISSUED");
		assertThat(moves.get(0).get("change").asInt()).isEqualTo(-1);
	}

}
