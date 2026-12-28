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
import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Beds from request to cleaning, and theatre from booking to finish, against Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WardsTheatreIntegrationTest {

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

	String adminToken;

	@Autowired
	AdminService adminService;

	@Autowired
	org.springframework.jdbc.core.JdbcTemplate jdbc;

	@Autowired
	com.hospitalManagement.demo.wards.WardService wardService;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		doctorToken = doctor("A");
		otherDoctorToken = doctor("B");
		nurseToken = staff(Role.NURSE);
		adminToken = admin();

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Ward" + run);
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

	private String wardId(String code) throws Exception {
		for (JsonNode w : call(get("/api/wards"), nurseToken, null, 200)) {
			if (w.get("code").asString().equals(code)) {
				return w.get("id").asString();
			}
		}
		throw new AssertionError("No ward " + code);
	}

	private int free(String code) throws Exception {
		for (JsonNode w : call(get("/api/wards"), nurseToken, null, 200)) {
			if (w.get("code").asString().equals(code)) {
				return w.get("free").asInt();
			}
		}
		throw new AssertionError("No ward " + code);
	}

	@Test
	void aBedIsAskedForGivenAndCleanedAfterTheyGoHome() throws Exception {
		String kids = wardId("KIDS");
		int freeBefore = free("KIDS");
		Map<String, Object> ask = Map.of("patientId", ada.getId(), "wardId", kids, "reason", "Watch overnight.",
				"carePlan", List.of("Observations every 2 hours"));
		call(post("/api/admissions"), nurseToken, ask, 403);
		JsonNode a = call(post("/api/admissions"), doctorToken, ask, 201);
		String id = a.get("id").asString();
		assertThat(a.get("status").asString()).isEqualTo("REQUESTED");
		call(post("/api/admissions"), doctorToken, ask, 409);

		JsonNode waiting = call(get("/api/admissions/waiting"), adminToken, null, 200);
		JsonNode mine = null;
		for (JsonNode w : waiting) {
			if (w.get("id").asString().equals(id)) {
				mine = w;
			}
		}
		assertThat(mine).isNotNull();
		String bed = mine.get("freeBeds").get(0).get("id").asString();

		call(post("/api/admissions/" + id + "/bed"), doctorToken, Map.of("bedId", bed), 403);
		JsonNode given = call(post("/api/admissions/" + id + "/bed"), adminToken, Map.of("bedId", bed), 200);
		assertThat(given.get("status").asString()).isEqualTo("ADMITTED");
		assertThat(given.get("day").asInt()).isEqualTo(1);
		assertThat(free("KIDS")).isEqualTo(freeBefore - 1);

		// The doctor moves the expected day home during the stay, or clears it.
		String later = LocalDate.now(java.time.ZoneId.of("Africa/Lagos")).plusDays(4).toString();
		call(put("/api/admissions/" + id + "/expected-home"), nurseToken, Map.of("date", later), 403);
		call(put("/api/admissions/" + id + "/expected-home"), doctorToken, Map.of("date", "2020-01-01"), 400);
		JsonNode moved = call(put("/api/admissions/" + id + "/expected-home"), doctorToken, Map.of("date", later), 200);
		assertThat(moved.get("expectedDischarge").asString()).isEqualTo(later);
		java.util.Map<String, Object> none = new java.util.HashMap<>();
		none.put("date", null);
		assertThat(
				call(put("/api/admissions/" + id + "/expected-home"), doctorToken, none, 200).get("expectedDischarge")
					.isNull())
			.isTrue();

		JsonNode ward = call(get("/api/wards/" + kids), nurseToken, null, 200);
		boolean seen = false;
		for (JsonNode b : ward.get("beds")) {
			if (b.get("id").asString().equals(bed)) {
				seen = b.get("stay").get("patient").get("id").asString().equals(ada.getId().toString());
			}
		}
		assertThat(seen).isTrue();

		// Each night is charged just after midnight, once; going home adds only nights
		// not yet charged.
		jdbc.update("UPDATE admission SET admitted_at = now() - interval '2 days' WHERE id = ?::uuid", id);
		wardService.chargeLastNight();
		wardService.chargeLastNight();
		String nights = "SELECT count(*) FROM charge WHERE source_type = 'ADMISSION_NIGHT' AND patient_id = ? AND status <> 'VOID'";
		assertThat(jdbc.queryForObject(nights, Integer.class, ada.getId())).isEqualTo(2);

		call(post("/api/admissions/" + id + "/discharge"), doctorToken, Map.of("summary", " "), 400);
		// The checklist is required, and what it says is checked against bookings and
		// prescriptions.
		call(post("/api/admissions/" + id + "/discharge"), doctorToken, Map.of("summary", "Home. Rest for a week."),
				400);
		Map<String, Object> booked = Map.of("summary", "Home.", "checklist",
				Map.of("meds", "NONE", "followUp", "BOOKED", "home", "FAMILY"));
		assertThat(call(post("/api/admissions/" + id + "/discharge"), doctorToken, booked, 409).get("error").asString())
			.contains("No follow-up is booked");
		Map<String, Object> meds = Map.of("summary", "Home.", "checklist",
				Map.of("meds", "AT_PHARMACY", "followUp", "NOT_NEEDED", "home", "FAMILY"));
		assertThat(call(post("/api/admissions/" + id + "/discharge"), doctorToken, meds, 409).get("error").asString())
			.contains("No take-home prescription");
		Map<String, Object> wrong = Map.of("summary", "Home.", "checklist",
				Map.of("meds", "NONE", "followUp", "NOT_NEEDED", "home", "TAXI"));
		call(post("/api/admissions/" + id + "/discharge"), doctorToken, wrong, 400);
		JsonNode home = call(post("/api/admissions/" + id + "/discharge"), doctorToken,
				Map.of("summary", "Home. Rest for a week.", "checklist",
						Map.of("meds", "NONE", "followUp", "NOT_NEEDED", "home", "TRANSPORT")),
				200);
		assertThat(home.get("checklist").get("home").asString()).isEqualTo("TRANSPORT");
		assertThat(jdbc.queryForObject(nights, Integer.class, ada.getId())).isEqualTo(2);
		assertThat(
				call(get("/api/admissions/" + id), doctorToken, null, 200).get("checklist").get("followUp").asString())
			.isEqualTo("NOT_NEEDED");
		call(post("/api/beds/" + bed + "/clean"), doctorToken, null, 403);
		call(post("/api/beds/" + bed + "/clean"), nurseToken, null, 200);
		call(post("/api/beds/" + bed + "/clean"), nurseToken, null, 409);
		assertThat(free("KIDS")).isEqualTo(freeBefore);
	}

	@Test
	void aBedOnAnotherWardOrAlreadyTakenIsRefused() throws Exception {
		String id = call(post("/api/admissions"), doctorToken,
				Map.of("patientId", ada.getId(), "wardId", wardId("WOM"), "reason", "Watch."), 201)
			.get("id")
			.asString();
		JsonNode other = call(get("/api/wards/" + wardId("KIDS")), nurseToken, null, 200).get("beds").get(0);
		call(post("/api/admissions/" + id + "/bed"), adminToken, Map.of("bedId", other.get("id").asString()), 400);
		call(post("/api/admissions/" + id + "/cancel"), otherDoctorToken, null, 403);
		assertThat(call(post("/api/admissions/" + id + "/cancel"), doctorToken, null, 200).get("status").asString())
			.isEqualTo("CANCELLED");
	}

	@Test
	void aSurgeryIsBookedInAFreeSlotAndStartsOnlyWhenEveryCheckIsTicked() throws Exception {
		JsonNode slots = call(get("/api/theatres/slots").param("minutes", "90").param("urgency", "PLANNED"),
				doctorToken, null, 200);
		JsonNode slot = slots.get(0);
		Map<String, Object> booking = Map.of("patientId", ada.getId(), "procedure", "Knee arthroscopy", "minutes", 90,
				"urgency", "PLANNED", "theatreId", slot.get("theatreId").asString(), "startsAt",
				slot.get("startsAt").asString());
		call(post("/api/surgeries"), nurseToken, booking, 403);
		JsonNode s = call(post("/api/surgeries"), doctorToken, booking, 201);
		String id = s.get("id").asString();
		assertThat(s.get("checks").size()).isEqualTo(6);

		// The same theatre at the same time is taken now.
		call(post("/api/surgeries"), otherDoctorToken, booking, 409);
		JsonNode again = call(get("/api/theatres/slots").param("minutes", "90").param("urgency", "PLANNED"),
				doctorToken, null, 200);
		for (JsonNode x : again) {
			assertThat(x.get("theatreId").asString() + x.get("startsAt").asString())
				.isNotEqualTo(slot.get("theatreId").asString() + slot.get("startsAt").asString());
		}

		for (String c : List.of("CONSENT", "FASTING", "BLOOD", "ALLERGY_BAND", "SITE_MARKED")) {
			call(post("/api/surgeries/" + id + "/checks/" + c), nurseToken, Map.of("done", true), 200);
		}
		JsonNode notYet = call(post("/api/surgeries/" + id + "/start"), doctorToken, null, 409);
		assertThat(notYet.get("error").asString()).contains("1 check");
		call(post("/api/surgeries/" + id + "/checks/ANAESTHETIST"), doctorToken, Map.of("done", true), 200);
		assertThat(call(post("/api/surgeries/" + id + "/start"), nurseToken, null, 200).get("status").asString())
			.isEqualTo("IN_THEATRE");
		call(post("/api/surgeries/" + id + "/checks/CONSENT"), nurseToken, Map.of("done", false), 409);
		call(post("/api/surgeries/" + id + "/cancel"), doctorToken, null, 409);
		assertThat(call(post("/api/surgeries/" + id + "/finish"), doctorToken, null, 200).get("status").asString())
			.isEqualTo("DONE");
	}

	@Test
	void theatreTimesOutsideOpeningHoursAreRefused() throws Exception {
		String theatre = call(get("/api/theatres/day"), nurseToken, null, 200).get("theatres")
			.get(0)
			.get("id")
			.asString();
		String late = java.time.LocalDate.now()
			.plusDays(10)
			.atTime(17, 30)
			.atZone(java.time.ZoneId.of("Africa/Lagos"))
			.toOffsetDateTime()
			.toString();
		call(post("/api/surgeries"), doctorToken, Map.of("patientId", ada.getId(), "procedure", "Long one", "minutes",
				90, "urgency", "PLANNED", "theatreId", theatre, "startsAt", late), 400);
		call(get("/api/theatres/day"), patientToken, null, 403);
	}

	@Test
	void aClosedTheatreIsNotOfferedOrBookedAndCantCloseOverASurgery() throws Exception {
		JsonNode slot = call(get("/api/theatres/slots").param("minutes", "60").param("urgency", "PLANNED"), doctorToken,
				null, 200)
			.get(0);
		String theatre = slot.get("theatreId").asString();
		java.time.OffsetDateTime at = java.time.OffsetDateTime.parse(slot.get("startsAt").asString());
		Map<String, Object> closure = Map.of("theatreId", theatre, "from", at.toString(), "to",
				at.plusMinutes(60).toString(), "reason", "Deep clean " + run);
		call(post("/api/theatres/closures"), nurseToken, closure, 403);
		JsonNode list = call(post("/api/theatres/closures"), adminToken, closure, 200);
		String closureId = null;
		for (JsonNode c : list) {
			if (c.get("reason").asString().equals("Deep clean " + run)) {
				closureId = c.get("id").asString();
			}
		}
		assertThat(closureId).isNotNull();
		for (JsonNode x : call(get("/api/theatres/slots").param("minutes", "60").param("urgency", "PLANNED"),
				doctorToken, null, 200)) {
			assertThat(x.get("theatreId").asString()
					+ java.time.OffsetDateTime.parse(x.get("startsAt").asString()).toInstant())
				.isNotEqualTo(theatre + at.toInstant());
		}
		Map<String, Object> booking = Map.of("patientId", ada.getId(), "procedure", "Hernia repair", "minutes", 60,
				"urgency", "PLANNED", "theatreId", theatre, "startsAt", at.toString());
		assertThat(call(post("/api/surgeries"), doctorToken, booking, 409).get("error").asString())
			.contains("is closed");

		call(post("/api/theatres/closures/" + closureId + "/reopen"), adminToken, null, 200);
		String surgery = call(post("/api/surgeries"), doctorToken, booking, 201).get("id").asString();
		assertThat(call(post("/api/theatres/closures"), adminToken, closure, 409).get("error").asString())
			.contains("Move them first");
		call(post("/api/surgeries/" + surgery + "/cancel"), doctorToken, null, 200);
	}

	@Test
	void theAdminSetsWhoIsOnCallAtNight() throws Exception {
		UUID doc = jdbc.queryForObject("SELECT id FROM doctor WHERE last_name = ?", UUID.class, "A" + run);
		java.time.LocalDate night = java.time.LocalDate.now(java.time.ZoneId.of("Africa/Lagos")).plusDays(3);
		var put = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/on-call");
		call(put, doctorToken, Map.of("date", night.toString(), "doctorIds", List.of(doc)), 403);
		JsonNode rota = call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/on-call"),
				adminToken, Map.of("date", night.toString(), "doctorIds", List.of(doc)), 200);
		assertThat(rota.get("hours").asString()).isEqualTo("18:00–08:00");
		assertThat(rota.get("nights").get(3).get("doctors").findValuesAsString("id")).contains(doc.toString());
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/on-call"), adminToken,
				Map.of("date", night.minusDays(5).toString(), "doctorIds", List.of(doc)), 400);
		call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/on-call"), adminToken,
				Map.of("date", night.toString(), "doctorIds", List.of()), 200);
		assertThat(call(get("/api/on-call"), nurseToken, null, 200).get("nights").get(3).get("doctors").size())
			.isZero();
		call(get("/api/on-call"), patientToken, null, 403);
	}

	@Test
	void theNightRunsFromSixInTheEveningToEightInTheMorning() {
		assertThat(com.hospitalManagement.demo.emergency.OnCallServiceAccess.covers(java.time.LocalTime.of(18, 0)))
			.isTrue();
		assertThat(com.hospitalManagement.demo.emergency.OnCallServiceAccess.covers(java.time.LocalTime.of(3, 0)))
			.isTrue();
		assertThat(com.hospitalManagement.demo.emergency.OnCallServiceAccess.covers(java.time.LocalTime.of(8, 0)))
			.isFalse();
		assertThat(com.hospitalManagement.demo.emergency.OnCallServiceAccess.covers(java.time.LocalTime.of(17, 59)))
			.isFalse();
	}

}
