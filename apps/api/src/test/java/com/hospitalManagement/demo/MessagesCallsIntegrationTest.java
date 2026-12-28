package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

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

/** Who may message whom, staff calls from ring to hang-up, and online visits. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MessagesCallsIntegrationTest {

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

	String run;

	Patient ada;

	String patientToken;

	String doctorToken;

	String otherDoctorToken;

	String nurseToken;

	String pharmacistToken;

	UUID doctorId;

	UUID nurseId;

	@BeforeEach
	void setUp() throws Exception {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		doctorToken = doctor("A");
		otherDoctorToken = doctor("B");
		nurseToken = staff(Role.NURSE);
		pharmacistToken = staff(Role.PHARMACIST);
		doctorId = id(doctorToken);
		nurseId = id(nurseToken);

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Msg" + run);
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

	private UUID id(String token) throws Exception {
		return UUID.fromString(call(get("/api/auth/me"), token, null, 200).get("id").asString());
	}

	private UUID book(LocalDate day) {
		return jdbc.queryForObject(
				"""
						INSERT INTO appointment (id, appointment_date, appointment_time, status, doctors_id, patient_id, created_at)
						VALUES (gen_random_uuid(), ?, '10:00', 'CONFIRMED', ?, ?, now()) RETURNING id
						""",
				UUID.class, day, doctorId, ada.getId());
	}

	private static LocalDate lagosToday() {
		return LocalDate.now(java.time.ZoneId.of("Africa/Lagos"));
	}

	@Test
	void staffMessageEachOtherAndPatientsOnlyTheirDoctor() throws Exception {
		JsonNode thread = call(post("/api/messages/with/" + doctorId), nurseToken, null, 200);
		String convo = thread.get("id").asString();
		assertThat(thread.get("with").get("role").asString()).isEqualTo("DOCTOR");
		// Opening it again, from either side, is the same conversation.
		assertThat(call(post("/api/messages/with/" + doctorId), nurseToken, null, 200).get("id").asString())
			.isEqualTo(convo);
		assertThat(call(post("/api/messages/with/" + nurseId), doctorToken, null, 200).get("id").asString())
			.isEqualTo(convo);

		call(post("/api/messages/" + convo), nurseToken, Map.of("text", "Kelechi is here, vitals done."), 201);
		call(post("/api/messages/" + convo), nurseToken, Map.of("text", "   "), 400);
		assertThat(call(get("/api/messages/unread"), doctorToken, null, 200).get("count").asInt()).isEqualTo(1);
		JsonNode read = call(get("/api/messages/" + convo), doctorToken, null, 200);
		assertThat(read.get("items").get(0).get("text").asString()).isEqualTo("Kelechi is here, vitals done.");
		assertThat(read.get("items").get(0).get("mine").asBoolean()).isFalse();
		assertThat(call(get("/api/messages/unread"), doctorToken, null, 200).get("count").asInt()).isZero();

		// Someone outside the conversation cannot read it, and admins do not use
		// messages.
		call(get("/api/messages/" + convo), pharmacistToken, null, 404);
		call(get("/api/messages"), admin(), null, 403);

		// A patient cannot message a doctor before booking, nor a nurse ever.
		call(post("/api/messages/with/" + doctorId), patientToken, null, 403);
		call(post("/api/messages/with/" + nurseId), patientToken, null, 403);
		call(post("/api/messages/with/" + ada.getId()), pharmacistToken, null, 403);
		assertThat(call(get("/api/messages/contacts"), patientToken, null, 200)).isEmpty();
		book(lagosToday().plusDays(3));
		JsonNode withDoctor = call(post("/api/messages/with/" + doctorId), patientToken, null, 200);
		assertThat(withDoctor.get("kind").asString()).isEqualTo("PATIENT");
		call(post("/api/messages/" + withDoctor.get("id").asString()), patientToken,
				Map.of("text", "Can I take it at night?"), 201);
		assertThat(call(get("/api/messages"), doctorToken, null, 200)).hasSize(2);

		// Messages are part of the record: the database refuses edits.
		assertThatThrownBy(
				() -> jdbc.update("UPDATE message SET body = 'changed' WHERE conversation_id = ?::uuid", convo))
			.hasMessageContaining("append-only");
	}

	@Test
	void aStaffCallRingsIsAnsweredAndEnds() throws Exception {
		String convo = call(post("/api/messages/with/" + doctorId), nurseToken, null, 200).get("id").asString();
		JsonNode ring = call(post("/api/calls"), nurseToken, Map.of("conversationId", convo, "video", true), 201);
		String callId = ring.get("id").asString();
		assertThat(ring.get("status").asString()).isEqualTo("RINGING");
		// Calling again while it rings joins the same call; it never rings twice.
		assertThat(call(post("/api/calls"), doctorToken, Map.of("conversationId", convo, "video", false), 201).get("id")
			.asString()).isEqualTo(callId);

		JsonNode incoming = call(get("/api/calls/incoming"), doctorToken, null, 200);
		assertThat(incoming).hasSize(1);
		assertThat(incoming.get(0).get("with").get("id").asString()).isEqualTo(nurseId.toString());
		assertThat(call(get("/api/calls/incoming"), nurseToken, null, 200)).isEmpty();

		// The caller gets a pass while it rings; the one being called only after
		// answering.
		call(post("/api/calls/" + callId + "/pass"), nurseToken, null, 200);
		call(post("/api/calls/" + callId + "/pass"), doctorToken, null, 409);
		call(post("/api/calls/" + callId + "/pass"), pharmacistToken, null, 404);
		call(post("/api/calls/" + callId + "/answer"), nurseToken, null, 409);
		assertThat(call(post("/api/calls/" + callId + "/answer"), doctorToken, null, 200).get("status").asString())
			.isEqualTo("LIVE");

		JsonNode pass = call(post("/api/calls/" + callId + "/pass"), doctorToken, null, 200);
		String[] parts = pass.get("token").asString().split("\\.");
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec("test-calls-secret-0123456789".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
		assertThat(Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString(mac.doFinal(parts[0].getBytes(StandardCharsets.US_ASCII)))).isEqualTo(parts[1]);
		JsonNode claims = json.readTree(Base64.getUrlDecoder().decode(parts[0]));
		assertThat(claims.get("call").asString()).isEqualTo(callId);
		assertThat(claims.get("sub").asString()).isEqualTo(doctorId.toString());
		assertThat(claims.get("video").asBoolean()).isTrue();

		assertThat(call(post("/api/calls/" + callId + "/end"), doctorToken, null, 200).get("status").asString())
			.isEqualTo("ENDED");
		call(post("/api/calls/" + callId + "/pass"), nurseToken, null, 409);
		JsonNode items = call(get("/api/messages/" + convo), nurseToken, null, 200).get("items");
		assertThat(items.get(items.size() - 1).get("type").asString()).isEqualTo("CALL");
		assertThat(items.get(items.size() - 1).get("callStatus").asString()).isEqualTo("ENDED");

		// A ring nobody answers becomes a missed call after 45 seconds.
		String second = call(post("/api/calls"), nurseToken, Map.of("conversationId", convo, "video", false), 201)
			.get("id")
			.asString();
		jdbc.update("UPDATE call SET created_at = now() - interval '60 seconds' WHERE id = ?::uuid", second);
		assertThat(call(get("/api/calls/incoming"), doctorToken, null, 200)).isEmpty();
		assertThat(call(get("/api/calls/" + second), nurseToken, null, 200).get("status").asString())
			.isEqualTo("MISSED");
		call(post("/api/calls/" + second + "/answer"), doctorToken, null, 409);
	}

	@Test
	void anOnlineVisitStartsWhenTheDoctorLetsTheWaitingPatientIn() throws Exception {
		UUID visit = book(lagosToday());
		UUID later = book(lagosToday().plusDays(1));
		// Patients never ring staff: calls with patients are online visits only.
		book(lagosToday().plusDays(2));
		String convo = call(post("/api/messages/with/" + doctorId), patientToken, null, 200).get("id").asString();
		call(post("/api/calls"), patientToken, Map.of("conversationId", convo, "video", true), 403);
		call(post("/api/calls"), doctorToken, Map.of("conversationId", convo, "video", true), 403);

		call(post("/api/online-visits/" + visit + "/let-in"), doctorToken, Map.of("video", true), 409);
		call(post("/api/online-visits/" + later + "/waiting"), patientToken, null, 409);
		JsonNode waiting = call(post("/api/online-visits/" + visit + "/waiting"), patientToken, null, 200);
		assertThat(waiting.get("call").isNull()).isTrue();

		JsonNode today = call(get("/api/online-visits/today"), doctorToken, null, 200);
		JsonNode row = null;
		for (JsonNode v : today) {
			if (v.get("appointmentId").asString().equals(visit.toString())) {
				row = v;
			}
		}
		assertThat(row).isNotNull();
		assertThat(row.get("waiting").asBoolean()).isTrue();
		assertThat(row.get("patient").get("name").asString()).isEqualTo("Ada Msg" + run);

		call(post("/api/online-visits/" + visit + "/let-in"), otherDoctorToken, Map.of("video", true), 403);
		JsonNode live = call(post("/api/online-visits/" + visit + "/let-in"), doctorToken, Map.of("video", true), 200);
		assertThat(live.get("status").asString()).isEqualTo("LIVE");
		JsonNode seen = call(post("/api/online-visits/" + visit + "/waiting"), patientToken, null, 200);
		assertThat(seen.get("call").get("id").asString()).isEqualTo(live.get("id").asString());
		call(post("/api/calls/" + live.get("id").asString() + "/pass"), patientToken, null, 200);
		call(post("/api/calls/" + live.get("id").asString() + "/pass"), nurseToken, null, 404);
		call(post("/api/calls/" + live.get("id").asString() + "/end"), patientToken, null, 200);
		// Answered and hung up: the booking counts as kept.
		assertThat(jdbc.queryForObject("SELECT status FROM appointment WHERE id = ?::uuid", String.class, visit))
			.isEqualTo("COMPLETED");
		// If the call dropped, the patient can wait again and the doctor let them back
		// in.
		call(post("/api/online-visits/" + visit + "/waiting"), patientToken, null, 200);
		JsonNode again = call(post("/api/online-visits/" + visit + "/let-in"), doctorToken, Map.of("video", true), 200);
		assertThat(again.get("id").asString()).isNotEqualTo(live.get("id").asString());
		call(post("/api/calls/" + again.get("id").asString() + "/end"), doctorToken, null, 200);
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

	@Test
	void aStaffCallIsAboutAPatientItsNoteGoesToTheRecordAndAPartIsShared() throws Exception {
		String convo = call(post("/api/messages/with/" + doctorId), nurseToken, null, 200).get("id").asString();
		String callId = call(post("/api/calls"), nurseToken, Map.of("conversationId", convo, "video", false), 201)
			.get("id")
			.asString();
		call(post("/api/calls/" + callId + "/answer"), doctorToken, null, 200);
		String base = "/api/calls/" + callId;

		// Nothing goes to a record, or is shared, until someone says who the call is
		// about.
		call(post(base + "/notes"), nurseToken, Map.of("body", "Checked the drip", "toRecord", true), 400);
		call(post(base + "/share"), doctorToken, Map.of("part", "ALLERGIES"), 400);
		call(put(base + "/about"), pharmacistToken, Map.of("patientId", ada.getId()), 404);
		JsonNode about = call(put(base + "/about"), nurseToken, Map.of("patientId", ada.getId()), 200).get("about");
		assertThat(about.get("name").asString()).isEqualTo("Ada Msg" + run);
		assertThat(about.get("setBy").asString()).isNotBlank();

		call(post(base + "/notes"), nurseToken, Map.of("body", "Only for us", "toRecord", false), 200);
		JsonNode notes = call(post(base + "/notes"), doctorToken,
				Map.of("body", "Agreed: obs every 2 hours tonight.", "toRecord", true), 200);
		assertThat(notes).hasSize(2);
		call(get(base + "/notes"), patientToken, null, 403);
		call(get(base + "/notes"), pharmacistToken, null, 404);

		JsonNode record = call(get("/api/records/" + ada.getId()), doctorToken, null, 200).get("callNotes");
		assertThat(record).hasSize(1);
		assertThat(record.get(0).get("body").asString()).isEqualTo("Agreed: obs every 2 hours tonight.");
		assertThat(record.get(0).get("with").asString()).isNotBlank();

		// Showing part of the record: doctors and nurses only; the other side sees it
		// while the call is open.
		call(post("/api/records/" + ada.getId() + "/allergies"), nurseToken,
				Map.of("substance", "Penicillin", "reaction", "Rash"), 201);
		call(post(base + "/share"), doctorToken, Map.of("part", "ALLERGIES"), 200);
		JsonNode seen = call(get(base + "/shared"), nurseToken, null, 200);
		assertThat(seen.get("lines").get(0).asString()).isEqualTo("Penicillin · Rash");
		assertThat(seen.get("mine").asBoolean()).isFalse();
		// Reading the record inside the share never writes plain contact details back.
		assertThat(jdbc.queryForObject("SELECT emergency_contact_name FROM patients WHERE id = ?", String.class,
				ada.getId()))
			.isNotEqualTo("Kin");
		call(post(base + "/share/stop"), doctorToken, null, 200);
		assertThat(call(get(base + "/shared"), nurseToken, null, 200)).isNull();
		call(post(base + "/share"), doctorToken, Map.of("part", "VITALS"), 200);
		call(post(base + "/end"), nurseToken, null, 200);
		assertThat(call(get(base + "/shared"), nurseToken, null, 200)).isNull();
		call(post(base + "/share"), doctorToken, Map.of("part", "VITALS"), 409);
	}

	@Test
	void aPhotoOrPdfGoesWithAMessageAndOnlyTheConversationOpensIt() throws Exception {
		String convo = call(post("/api/messages/with/" + doctorId), nurseToken, null, 200).get("id").asString();
		byte[] png = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 };
		byte[] html = "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8);

		// What the file says it is does not count: a page renamed .png is refused.
		mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
			.multipart("/api/messages/" + convo + "/files")
			.file(new org.springframework.mock.web.MockMultipartFile("file", "x.png", "image/png", html))
			.header("Authorization", nurseToken)).andExpect(status().is(415));
		String sent = mvc
			.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.multipart("/api/messages/" + convo + "/files")
				.file(new org.springframework.mock.web.MockMultipartFile("file", "../../wound photo!.jpeg", "image/png",
						png))
				.param("text", "The dressing this morning")
				.header("Authorization", nurseToken))
			.andExpect(status().is(201))
			.andReturn()
			.getResponse()
			.getContentAsString();
		JsonNode item = json.readTree(sent);
		assertThat(item.get("attachment").get("name").asString()).isEqualTo("wound photo.png");
		assertThat(item.get("attachment").get("mime").asString()).isEqualTo("image/png");
		String fileId = item.get("attachment").get("id").asString();

		JsonNode thread = call(get("/api/messages/" + convo), doctorToken, null, 200).get("items");
		assertThat(thread.get(thread.size() - 1).get("attachment").get("id").asString()).isEqualTo(fileId);
		var got = mvc.perform(get("/api/messages/files/" + fileId).header("Authorization", doctorToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse();
		assertThat(got.getContentAsByteArray()).isEqualTo(png);
		assertThat(got.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
		assertThat(got.getHeader("Content-Security-Policy")).contains("sandbox");
		mvc.perform(get("/api/messages/files/" + fileId).header("Authorization", pharmacistToken))
			.andExpect(status().is(404));
		mvc.perform(get("/api/messages/files/" + fileId).header("Authorization", patientToken))
			.andExpect(status().is(404));
	}

	@Test
	void aThirdPersonIsAskedIntoALiveCallAndLeavesWithoutEndingIt() throws Exception {
		String convo = call(post("/api/messages/with/" + doctorId), nurseToken, null, 200).get("id").asString();
		String callId = call(post("/api/calls"), nurseToken, Map.of("conversationId", convo, "video", false), 201)
			.get("id")
			.asString();
		String base = "/api/calls/" + callId;
		UUID pharmacistId = id(pharmacistToken);
		// Not before it is answered.
		call(post(base + "/invite"), nurseToken, Map.of("userId", pharmacistId), 409);
		call(post(base + "/answer"), doctorToken, null, 200);
		call(post(base + "/invite"), nurseToken, Map.of("userId", ada.getId()), 400);
		call(post(base + "/invite"), nurseToken, Map.of("userId", doctorId), 409);
		call(post(base + "/invite"), pharmacistToken, Map.of("userId", pharmacistId), 404);
		JsonNode live = call(post(base + "/invite"), nurseToken, Map.of("userId", pharmacistId), 200);
		assertThat(live.get("guests").get(0).get("status").asString()).isEqualTo("INVITED");

		// It rings for them, showing who asked; no pass until they answer.
		JsonNode ringing = call(get("/api/calls/incoming"), pharmacistToken, null, 200);
		assertThat(ringing).hasSize(1);
		assertThat(ringing.get(0).get("with").get("id").asString()).isEqualTo(nurseId.toString());
		assertThat(ringing.get(0).get("guest").asBoolean()).isTrue();
		call(post(base + "/pass"), pharmacistToken, null, 409);
		call(get(base + "/notes"), pharmacistToken, null, 409);
		call(post(base + "/answer"), pharmacistToken, null, 200);
		call(get(base + "/notes"), pharmacistToken, null, 200);
		call(post(base + "/pass"), pharmacistToken, null, 200);
		assertThat(call(get("/api/calls/incoming"), pharmacistToken, null, 200)).isEmpty();

		// The guest leaves: the call goes on for the other two, and the guest cannot get
		// back in on that pass.
		call(post(base + "/end"), pharmacistToken, null, 200);
		assertThat(call(get(base), nurseToken, null, 200).get("status").asString()).isEqualTo("LIVE");
		call(post(base + "/pass"), pharmacistToken, null, 404);

		// Asked again, they can join again; when the pair hang up, it ends for everyone.
		call(post(base + "/invite"), doctorToken, Map.of("userId", pharmacistId), 200);
		call(post(base + "/answer"), pharmacistToken, null, 200);
		call(post(base + "/end"), doctorToken, null, 200);
		JsonNode done = call(get(base), nurseToken, null, 200);
		assertThat(done.get("status").asString()).isEqualTo("ENDED");
		assertThat(done.get("guests").get(0).get("status").asString()).isEqualTo("LEFT");
	}

}
