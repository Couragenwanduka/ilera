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
import com.hospitalManagement.demo.visits.PatientAllergy;
import com.hospitalManagement.demo.visits.PatientAllergyRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Prescribing, the allergy check, the second-person check and stock, against Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PharmacyIntegrationTest {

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

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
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

	private String medicine(String name, String strength) throws Exception {
		for (JsonNode m : call(get("/api/medicines"), doctorToken, null, 200)) {
			if (m.get("name").asString().equals(name) && m.get("strength").asString().equals(strength)) {
				return m.get("id").asString();
			}
		}
		throw new AssertionError("No medicine " + name);
	}

	private Map<String, Object> rx(String medicineId, int quantity) {
		return Map.of("patientId", ada.getId(), "items",
				List.of(Map.of("medicineId", medicineId, "directions", "Take 1 tablet a day.", "quantity", quantity)));
	}

	private int stock(String medicineId) throws Exception {
		for (JsonNode m : call(get("/api/medicines"), pharmacistToken, null, 200)) {
			if (m.get("id").asString().equals(medicineId)) {
				return m.get("inStock").asInt();
			}
		}
		throw new AssertionError("No medicine " + medicineId);
	}

	@Test
	void aMedicineThatClashesWithARecordedAllergyIsRefused() throws Exception {
		PatientAllergy a = new PatientAllergy();
		a.setPatientId(ada.getId());
		a.setSubstance("Penicillin");
		a.setRecordedBy(ada.getId());
		a.setRecordedAt(java.time.OffsetDateTime.now());
		allergies.save(a);

		JsonNode refused = call(post("/api/prescriptions"), doctorToken, rx(medicine("Amoxicillin", "500 mg"), 21),
				409);
		assertThat(refused.get("error").asString()).contains("penicillin").contains("Ada");
		call(post("/api/prescriptions"), doctorToken, rx(medicine("Azithromycin", "500 mg"), 3), 201);
	}

	@Test
	void fromDoctorToWindowWithASecondPersonCheckAndStockTakenOff() throws Exception {
		String para = medicine("Paracetamol", "1 g");
		int before = stock(para);
		call(post("/api/prescriptions"), nurseToken, rx(para, 16), 403);
		JsonNode made = call(post("/api/prescriptions"), doctorToken, rx(para, 16), 201);
		String id = made.get("id").asString();
		assertThat(made.get("reference").asString()).startsWith("RX-");
		assertThat(made.get("status").asString()).isEqualTo("NEW");

		call(get("/api/pharmacy/queue"), doctorToken, null, 403);
		call(get("/api/pharmacy/queue"), patientToken, null, 403);
		assertThat(call(get("/api/pharmacy/queue"), pharmacistToken, null, 200).get("fresh")
			.findValues("id")
			.stream()
			.map(JsonNode::asString)).contains(id);

		call(post("/api/prescriptions/" + id + "/collect"), pharmacistToken, null, 409);
		call(post("/api/prescriptions/" + id + "/start"), pharmacistToken, null, 200);
		call(post("/api/prescriptions/" + id + "/start"), secondPharmacistToken, null, 409);
		call(post("/api/prescriptions/" + id + "/cancel"), doctorToken, null, 409);

		// The person who prepared it cannot also check it.
		JsonNode same = call(post("/api/prescriptions/" + id + "/ready"), pharmacistToken, null, 409);
		assertThat(same.get("error").asString()).contains("Another pharmacist");
		JsonNode ready = call(post("/api/prescriptions/" + id + "/ready"), secondPharmacistToken, null, 200);
		assertThat(ready.get("status").asString()).isEqualTo("READY");
		assertThat(stock(para)).isEqualTo(before - 16);

		String ref = made.get("reference").asString();
		JsonNode found = call(get("/api/pharmacy/find").param("reference", ref.substring(3)), pharmacistToken, null,
				200);
		assertThat(found.get("dateOfBirth").asString()).isEqualTo("1990-01-01");
		call(post("/api/prescriptions/" + id + "/collect"), pharmacistToken, null, 200);
		call(post("/api/prescriptions/" + id + "/collect"), pharmacistToken, null, 409);
	}

	@Test
	void notEnoughOnTheShelfStopsItUntilTheShelfIsCounted() throws Exception {
		String furo = medicine("Furosemide", "40 mg");
		call(post("/api/medicines/" + furo + "/count"), doctorToken, Map.of("inStock", 2), 403);
		call(post("/api/medicines/" + furo + "/count"), pharmacistToken, Map.of("inStock", 2), 200);
		String id = call(post("/api/prescriptions"), doctorToken, rx(furo, 5), 201).get("id").asString();
		call(post("/api/prescriptions/" + id + "/start"), pharmacistToken, null, 200);
		JsonNode low = call(post("/api/prescriptions/" + id + "/ready"), secondPharmacistToken, null, 409);
		assertThat(low.get("error").asString()).contains("only 2");

		call(post("/api/medicines/" + furo + "/count"), pharmacistToken, Map.of("inStock", 20), 200);
		call(post("/api/prescriptions/" + id + "/ready"), secondPharmacistToken, null, 200);
		assertThat(stock(furo)).isEqualTo(15);
	}

	@Test
	void theDoctorCanCancelUntilThePharmacyStarts() throws Exception {
		String id = call(post("/api/prescriptions"), doctorToken, rx(medicine("Aspirin", "75 mg"), 30), 201).get("id")
			.asString();
		call(post("/api/prescriptions/" + id + "/cancel"), otherDoctorToken, null, 403);
		assertThat(call(post("/api/prescriptions/" + id + "/cancel"), doctorToken, null, 200).get("status").asString())
			.isEqualTo("CANCELLED");
		call(post("/api/prescriptions/" + id + "/start"), pharmacistToken, null, 409);
	}

}
