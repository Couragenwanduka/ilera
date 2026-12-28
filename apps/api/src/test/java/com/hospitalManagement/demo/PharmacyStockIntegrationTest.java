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
import com.hospitalManagement.demo.visits.PatientAllergy;
import com.hospitalManagement.demo.visits.PatientAllergyRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Batches, expiry, write-offs, restock requests and the safety log, against Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PharmacyStockIntegrationTest {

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

	String pharmacistToken;

	String secondPharmacistToken;

	@Autowired
	PatientAllergyRepository allergies;

	@Autowired
	org.springframework.jdbc.core.JdbcTemplate jdbc;

	@Autowired
	com.hospitalManagement.demo.admin.AdminService adminService;

	String adminToken;

	String medicineId;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		adminToken = admin();
		medicineId = UUID.randomUUID().toString();
		// A medicine of this test's own, so the shared seeded stock is never touched.
		jdbc.update(
				"INSERT INTO medicine (id, name, strength, form, shelf, in_stock, reorder_level) VALUES (?::uuid, ?, '10 mg', 'tablets', 'T1', 0, 20)",
				medicineId, "Testamol " + run);
		doctorToken = doctor("A");
		otherDoctorToken = doctor("B");
		nurseToken = staff(Role.NURSE);
		pharmacistToken = staff(Role.PHARMACIST, "1");
		secondPharmacistToken = staff(Role.PHARMACIST, "2");

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Rx" + run);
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
		com.hospitalManagement.demo.admin.AdminDTO a = new com.hospitalManagement.demo.admin.AdminDTO();
		a.setFirstName("Stock");
		a.setLastName("Admin" + run);
		a.setEmail("admin-" + run + "@test.ilera.ng");
		a.setPhoneNumber("08000000020");
		a.setPassword(PASSWORD);
		adminService.createAdmin(a);
		return "Bearer " + jwt.generateToken(a.getEmail(), Role.ADMIN.authority());
	}

	private int stock() {
		return jdbc.queryForObject("SELECT in_stock FROM medicine WHERE id = ?::uuid", Integer.class, medicineId);
	}

	private String dispense(int quantity, int expected) throws Exception {
		String id = call(post("/api/prescriptions"), doctorToken,
				Map.of("patientId", ada.getId(), "items", List
					.of(Map.of("medicineId", medicineId, "directions", "Take 1 tablet a day.", "quantity", quantity))),
				201)
			.get("id")
			.asString();
		call(post("/api/prescriptions/" + id + "/start"), pharmacistToken, null, 200);
		call(post("/api/prescriptions/" + id + "/ready"), secondPharmacistToken, null, expected);
		return id;
	}

	private Map<String, Object> batch(String no, LocalDate expires, int qty) {
		return Map.of("medicineId", medicineId, "batchNo", no, "expiresOn", expires.toString(), "quantity", qty);
	}

	@Test
	void stockLeavesFromTheBatchThatExpiresFirstAndNeverWhenOutOfDate() throws Exception {
		LocalDate today = LocalDate.now(com.hospitalManagement.demo.config.ClockConfig.LAGOS);
		call(post("/api/pharmacy/batches"), doctorToken, batch("LATE", today.plusDays(200), 30), 403);
		call(post("/api/pharmacy/batches"), pharmacistToken, batch("LATE", today.plusDays(200), 30), 201);
		call(post("/api/pharmacy/batches"), pharmacistToken, batch("soon", today.plusDays(10), 10), 201);
		call(post("/api/pharmacy/batches"), pharmacistToken, batch("SOON", today.plusDays(20), 5), 409);
		call(post("/api/pharmacy/batches"), pharmacistToken, batch("OLD", today, 5), 400);
		assertThat(stock()).isEqualTo(40);

		dispense(12, 200);
		JsonNode left = call(get("/api/pharmacy/batches?medicineId=" + medicineId), pharmacistToken, null, 200);
		assertThat(left).hasSize(1);
		assertThat(left.get(0).get("batchNo").asString()).isEqualTo("LATE");
		assertThat(left.get(0).get("left").asInt()).isEqualTo(28);
		assertThat(stock()).isEqualTo(28);

		// The late batch goes out of date: none of it can be given, and it shows on the
		// expiry list.
		jdbc.update("UPDATE medicine_batch SET expires_on = ? WHERE medicine_id = ?::uuid AND batch_no = 'LATE'", today,
				medicineId);
		dispense(2, 409);
		JsonNode expiry = call(get("/api/pharmacy/expiry?days=30"), adminToken, null, 200);
		assertThat(expiry.get("expired").asInt()).isGreaterThanOrEqualTo(1);
		String lateId = left.get(0).get("id").asString();

		// A count cannot hide stock that a batch still holds.
		call(post("/api/medicines/" + medicineId + "/count"), pharmacistToken, Map.of("inStock", 5), 409);
		call(post("/api/pharmacy/batches/" + lateId + "/write-off"), pharmacistToken,
				Map.of("quantity", 29, "reason", "EXPIRED"), 400);
		call(post("/api/pharmacy/batches/" + lateId + "/write-off"), pharmacistToken,
				Map.of("quantity", 28, "reason", "EXPIRED"), 200);
		assertThat(stock()).isZero();
		Integer writtenOff = jdbc.queryForObject(
				"SELECT count(*) FROM stock_movement WHERE medicine_id = ?::uuid AND reason = 'WRITTEN_OFF'",
				Integer.class, medicineId);
		assertThat(writtenOff).isEqualTo(1);
	}

	@Test
	void restockGoesFromAskedToApprovedToReceivedAsBatches() throws Exception {
		Map<String, Object> ask = Map.of("note", "Running low", "lines",
				List.of(Map.of("medicineId", medicineId, "quantity", 200, "unitCostKobo", 5000)));
		call(post("/api/restock"), adminToken, ask, 403);
		JsonNode asked = call(post("/api/restock"), pharmacistToken, ask, 201);
		String id = asked.get("id").asString();
		String line = asked.get("lines").get(0).get("id").asString();
		assertThat(asked.get("reference").asString()).startsWith("RQ-");
		assertThat(asked.get("totalKobo").asLong()).isEqualTo(1_000_000);

		call(post("/api/restock/" + id + "/receive"), pharmacistToken, Map.of("lines", List.of()), 409);
		call(post("/api/restock/" + id + "/approve"), pharmacistToken,
				Map.of("lines", List.of(Map.of("lineId", line, "quantity", 120))), 403);
		call(post("/api/restock/" + id + "/approve"), adminToken,
				Map.of("lines", List.of(Map.of("lineId", line, "quantity", 0))), 400);
		JsonNode approved = call(post("/api/restock/" + id + "/approve"), adminToken, Map.of("lines",
				List.of(Map.of("lineId", line, "quantity", 120)), "note", "Most of the old batch is still good."), 200);
		assertThat(approved.get("status").asString()).isEqualTo("APPROVED");
		assertThat(approved.get("decidedBy").asString()).isEqualTo("Stock Admin" + run);
		call(put("/api/restock/" + id), pharmacistToken, ask, 409);
		call(post("/api/restock/" + id + "/send-back"), adminToken, Map.of("note", "No"), 409);

		LocalDate expires = LocalDate.now().plusYears(1);
		call(post("/api/restock/" + id + "/receive"), pharmacistToken,
				Map.of("lines", List.of(Map.of("lineId", line, "quantity", 110))), 400);
		JsonNode received = call(post("/api/restock/" + id + "/receive"), pharmacistToken, Map.of("lines", List
			.of(Map.of("lineId", line, "quantity", 110, "batchNo", "RQ" + run, "expiresOn", expires.toString()))), 200);
		assertThat(received.get("status").asString()).isEqualTo("RECEIVED");
		assertThat(received.get("lines").get(0).get("receivedQty").asInt()).isEqualTo(110);
		assertThat(stock()).isEqualTo(110);
		assertThat(call(get("/api/restock"), adminToken, null, 200).get("receivedThisMonthKobo").asLong())
			.isGreaterThanOrEqualTo(550_000);
	}

	@Test
	void theAskerCanChangeOrCancelUntilTheAdminDecides() throws Exception {
		Map<String, Object> ask = Map.of("lines", List.of(Map.of("medicineId", medicineId, "quantity", 50)));
		String id = call(post("/api/restock"), pharmacistToken, ask, 201).get("id").asString();
		call(put("/api/restock/" + id), secondPharmacistToken, ask, 403);
		JsonNode changed = call(put("/api/restock/" + id), pharmacistToken,
				Map.of("lines", List.of(Map.of("medicineId", medicineId, "quantity", 80))), 200);
		assertThat(changed.get("lines").get(0).get("askedQty").asInt()).isEqualTo(80);
		assertThat(changed.get("totalKobo").isNull()).isTrue();
		call(post("/api/restock/" + id + "/send-back"), adminToken, Map.of("note", "Order next month"), 200);
		call(post("/api/restock/" + id + "/cancel"), pharmacistToken, null, 409);
	}

	@Test
	void theAllergyCheckLeavesATraceWhenItStopsAPrescription() throws Exception {
		jdbc.update("UPDATE medicine SET allergy_group = 'test-group' WHERE id = ?::uuid", medicineId);
		jdbc.update(
				"INSERT INTO patient_allergy (id, patient_id, substance, recorded_by) VALUES (?, ?, 'test-group', ?)",
				UUID.randomUUID(), ada.getId(), ada.getId());
		call(post("/api/prescriptions"), doctorToken, Map.of("patientId", ada.getId(), "items",
				List.of(Map.of("medicineId", medicineId, "directions", "Take 1.", "quantity", 1))), 409);
		JsonNode s = call(get("/api/pharmacy/safety"), pharmacistToken, null, 200);
		assertThat(s.get("heldToday").asInt()).isGreaterThanOrEqualTo(1);
		assertThat(s.get("holds").findValuesAsString("hospitalNumber")).contains(ada.getHospitalNumber());
		call(get("/api/pharmacy/safety"), adminToken, null, 403);
	}

}
