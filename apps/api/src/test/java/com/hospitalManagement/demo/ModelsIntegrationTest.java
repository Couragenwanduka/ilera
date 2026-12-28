package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;
import com.hospitalManagement.demo.appointment.Appointment;
import com.hospitalManagement.demo.appointment.AppointmentRepository;
import com.hospitalManagement.demo.appointment.AppointmentStatus;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.consent.ConsentKind;
import com.hospitalManagement.demo.consent.ConsentService;
import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Phase 3: the prediction log, its outcomes, and the de-identified copy, against
 * Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ModelsIntegrationTest {

	private static final String PASSWORD = "test-pass-1234";

	@Autowired
	MockMvc mvc;

	@Autowired
	PatientService patientService;

	@Autowired
	DoctorService doctorService;

	@Autowired
	AdminService adminService;

	@Autowired
	ConsentService consents;

	@Autowired
	AppointmentRepository appointments;

	@Autowired
	JwtUtil jwt;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	ObjectMapper json;

	@Value("${research.secret}")
	String secret;

	String run;

	Doctor doctor;

	String adminToken;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Ola");
		d.setLastName("Doc" + run);
		d.setEmail("mdoc-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000030");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("MLIC-" + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		doctor = doctorService.createDoctor(d);
		AdminDTO a = new AdminDTO();
		a.setFirstName("Model");
		a.setLastName("Admin" + run);
		a.setEmail("madmin-" + run + "@test.ilera.ng");
		a.setPhoneNumber("08000000031");
		a.setPassword(PASSWORD);
		adminService.createAdmin(a);
		adminToken = "Bearer " + jwt.generateToken(a.getEmail(), Role.ADMIN.authority());
	}

	private Patient patient(String first, LocalDate born) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(first);
		p.setLastName("Model" + run);
		p.setEmail(first.toLowerCase() + "-m" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(born);
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		return patientService.createPatient(p);
	}

	private Appointment book(Patient p, LocalDate day, AppointmentStatus status) {
		Appointment a = new Appointment();
		a.setPatient(p);
		a.setDoctor(doctor);
		a.setAppointmentDate(day);
		a.setAppointmentTime(LocalTime.of(9, 30));
		a.setReason("Private reason " + run);
		a.setStatus(status);
		return appointments.save(a);
	}

	private JsonNode call(MockHttpServletRequestBuilder req, String token, int expected) throws Exception {
		req.header("Authorization", token).contentType(MediaType.APPLICATION_JSON);
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	private String pid(UUID id) throws Exception {
		Mac m = Mac.getInstance("HmacSHA256");
		m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
		return Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString(m.doFinal(id.toString().getBytes(StandardCharsets.UTF_8)))
			.substring(0, 22);
	}

	@Test
	void predictionsAreLoggedOnceADayAndTheirOutcomeIsFilledInOnce() throws Exception {
		Patient ada = patient("Ada", LocalDate.of(1990, 1, 1));
		Appointment next = book(ada, LocalDate.now(ClockConfig.LAGOS).plusDays(1), AppointmentStatus.CONFIRMED);
		String patientToken = "Bearer " + jwt.generateToken(ada.getEmail(), Role.PATIENT.authority());
		call(post("/api/admin/models/run"), patientToken, 403);

		assertThat(call(post("/api/admin/models/run"), adminToken, 200).get("logged").asInt()).isPositive();
		call(post("/api/admin/models/run"), adminToken, 200);
		Integer rows = jdbc.queryForObject("SELECT count(*) FROM prediction WHERE model = 'missed' AND subject_id = ?",
				Integer.class, next.getId());
		assertThat(rows).isEqualTo(1);
		String inputs = jdbc.queryForObject("SELECT inputs::text FROM prediction WHERE subject_id = ?", String.class,
				next.getId());
		assertThat(inputs).doesNotContain("Ada").doesNotContain("Private reason");

		// The booking is missed: the outcome is filled in, once.
		next.setStatus(AppointmentStatus.MISSED);
		next.setMissedBy(UUID.randomUUID());
		next.setMissedAt(OffsetDateTime.now());
		appointments.save(next);
		call(post("/api/admin/models/run"), adminToken, 200);
		assertThat(
				jdbc.queryForObject("SELECT outcome FROM prediction WHERE subject_id = ?", Integer.class, next.getId()))
			.isEqualTo(1);

		// The prediction itself can never change, nor be deleted.
		assertThatThrownBy(() -> jdbc.update("UPDATE prediction SET score = 0.99 WHERE subject_id = ?", next.getId()))
			.hasMessageContaining("outcome");
		assertThatThrownBy(() -> jdbc.update("DELETE FROM prediction WHERE subject_id = ?", next.getId()))
			.hasMessageContaining("kept");

		JsonNode models = call(get("/api/admin/models"), adminToken, 200).get("models");
		assertThat(models).hasSize(6);
		JsonNode missed = models.get(2);
		assertThat(missed.get("card").get("model").asString()).isEqualTo("missed");
		assertThat(missed.get("measured").asInt()).isPositive();
	}

	@Test
	void theDeidentifiedCopyHoldsOnlyConsentingPatientsWithNoNamesAndShiftedDates() throws Exception {
		Patient yes = patient("Yemi", LocalDate.of(1987, 6, 1));
		Patient changed = patient("Chika", LocalDate.of(1970, 1, 1));
		Patient never = patient("Nkem", LocalDate.of(2000, 1, 1));
		consents.record(yes.getId(), ConsentKind.MODEL_TRAINING, true, "v1", yes.getId());
		consents.record(changed.getId(), ConsentKind.MODEL_TRAINING, true, "v1", changed.getId());
		consents.record(changed.getId(), ConsentKind.MODEL_TRAINING, false, "v1", changed.getId());
		LocalDate day = LocalDate.of(2026, 3, 4);
		book(yes, day, AppointmentStatus.COMPLETED);
		book(never, day, AppointmentStatus.COMPLETED);

		JsonNode build = call(post("/api/admin/research/rebuild"), adminToken, 200);
		assertThat(build.get("patients").asInt()).isPositive();

		List<String> pids = jdbc.queryForList("SELECT pid FROM research.patient", String.class);
		assertThat(pids).contains(pid(yes.getId())).doesNotContain(pid(changed.getId()), pid(never.getId()));
		assertThat(jdbc.queryForObject("SELECT age_band FROM research.patient WHERE pid = ?", String.class,
				pid(yes.getId())))
			.matches("\\d+-\\d+");

		var row = jdbc.queryForMap("SELECT day, weekday, specialty FROM research.appointment WHERE pid = ?",
				pid(yes.getId()));
		LocalDate shifted = ((java.sql.Date) row.get("day")).toLocalDate();
		assertThat(shifted).isNotEqualTo(day);
		assertThat(shifted.getDayOfWeek()).isEqualTo(day.getDayOfWeek());
		assertThat(java.time.temporal.ChronoUnit.DAYS.between(day, shifted) % 7).isZero();
		assertThat(row.get("specialty")).isEqualTo("Cardiology");

		// Nothing in the copy carries a name, contact or free text.
		String everything = String.join(" ", jdbc.queryForList(
				"SELECT row_to_json(t)::text FROM (SELECT * FROM research.patient p JOIN research.appointment a USING (pid)) t",
				String.class));
		assertThat(everything).doesNotContain("Yemi", "Model" + run, "08000000000", "Test Road", "Private reason",
				yes.getId().toString());
	}

	@Autowired
	com.hospitalManagement.demo.forecasts.ForecastService forecasts;

	@Autowired
	java.time.Clock clock;

	@Test
	void theTrainedModelIsAskedQuietlyOnlyAboutConsentingPatientsAndSeesNoIds() throws Exception {
		Patient yes = patient("Shola", LocalDate.of(1999, 5, 5));
		Patient no = patient("Nneka", LocalDate.of(1999, 5, 5));
		consents.record(yes.getId(), ConsentKind.MODEL_TRAINING, true, "v1", yes.getId());
		LocalDate tomorrow = LocalDate.now(ClockConfig.LAGOS).plusDays(1);
		Appointment yesBooking = book(yes, tomorrow, AppointmentStatus.CONFIRMED);
		Appointment noBooking = book(no, tomorrow, AppointmentStatus.CONFIRMED);

		java.util.List<String> bodies = new java.util.concurrent.CopyOnWriteArrayList<>();
		com.sun.net.httpserver.HttpServer stub = com.sun.net.httpserver.HttpServer
			.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
		stub.createContext("/predict/missed", ex -> {
			String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
			bodies.add(body + " secret=" + ex.getRequestHeaders().getFirst("X-Ml-Secret"));
			int n = json.readTree(body).get("rows").size();
			String scores = String.join(",", java.util.Collections.nCopies(n, "0.42"));
			byte[] out = ("{\"model\":\"missed-ml\",\"version\":\"3\",\"data\":\"synthetic\",\"scores\":[" + scores
					+ "]}")
				.getBytes(StandardCharsets.UTF_8);
			ex.getResponseHeaders().add("Content-Type", "application/json");
			ex.sendResponseHeaders(200, out.length);
			ex.getResponseBody().write(out);
			ex.close();
		});
		stub.start();
		try {
			String url = "http://127.0.0.1:" + stub.getAddress().getPort();
			var ml = new com.hospitalManagement.demo.models.MlClient(url, "stub-secret-0123456789");
			var log = new com.hospitalManagement.demo.models.PredictionLog(jdbc, forecasts, json, clock, false, ml);
			log.run();
		}
		finally {
			stub.stop(0);
		}

		var rows = jdbc.queryForList("SELECT subject_id, mode, version, score FROM prediction WHERE model = 'missed-ml'"
				+ " AND subject_id IN (?, ?)", yesBooking.getId(), noBooking.getId());
		assertThat(rows).hasSize(1);
		assertThat(rows.get(0).get("subject_id")).isEqualTo(yesBooking.getId());
		assertThat(rows.get(0).get("mode")).isEqualTo("SHADOW");
		assertThat(rows.get(0).get("version")).isEqualTo("3");
		String sent = String.join(" ", bodies);
		assertThat(sent).contains("secret=stub-secret-0123456789")
			.doesNotContain("Shola", "Nneka", yesBooking.getId().toString(), yes.getId().toString(), "Private reason",
					tomorrow.toString());

		// What staff see is unchanged: the reminder list still uses the counting rule.
		assertThat(forecasts.missed().bookings()).noneMatch(b -> Double.valueOf(0.42).equals(b.chance()));

		// The outcome is filled in for the shadow guess too.
		yesBooking.setStatus(AppointmentStatus.MISSED);
		yesBooking.setMissedBy(UUID.randomUUID());
		yesBooking.setMissedAt(OffsetDateTime.now());
		appointments.save(yesBooking);
		call(post("/api/admin/models/run"), adminToken, 200);
		assertThat(jdbc.queryForObject("SELECT outcome FROM prediction WHERE model = 'missed-ml' AND subject_id = ?",
				Integer.class, yesBooking.getId()))
			.isEqualTo(1);

		// With the service down, the log still runs and nothing breaks.
		var down = new com.hospitalManagement.demo.models.MlClient("http://127.0.0.1:9", "stub-secret-0123456789");
		new com.hospitalManagement.demo.models.PredictionLog(jdbc, forecasts, json, clock, false, down).run();
		assertThat(down.status().state()).isEqualTo("DOWN");
		assertThat(call(get("/api/admin/models"), adminToken, 200).get("ml").get("state").asString()).isEqualTo("OFF");
	}

	private UUID reading(Patient p, int respRate, String note) {
		UUID visit = UUID.randomUUID();
		jdbc.update(
				"INSERT INTO visit (id, patient_id, kind, priority, status, checked_in_by) VALUES (?, ?, 'WALK_IN', 'ROUTINE', 'READY', ?)",
				visit, p.getId(), UUID.randomUUID());
		UUID id = UUID.randomUUID();
		jdbc.update(
				"INSERT INTO vital_signs (id, visit_id, patient_id, resp_rate, pulse, spo2, consciousness, on_oxygen, note,"
						+ " sent, recorded_by, recorded_at) VALUES (?, ?, ?, ?, 96, 95, 'ALERT', false, ?, true, ?, now() - interval '3 hours')",
				id, visit, p.getId(), respRate, note, UUID.randomUUID());
		return id;
	}

	@Test
	void theDeteriorationModelIsAskedQuietlyAboutNewReadingsOfConsentingPatients() throws Exception {
		Patient yes = patient("Tobi", LocalDate.of(1960, 2, 2));
		Patient no = patient("Ngozi", LocalDate.of(1960, 2, 2));
		consents.record(yes.getId(), ConsentKind.MODEL_TRAINING, true, "v1", yes.getId());
		UUID yesReading = reading(yes, 26, "Private note " + run);
		UUID noReading = reading(no, 26, "Private note " + run);

		java.util.List<String> bodies = new java.util.concurrent.CopyOnWriteArrayList<>();
		com.sun.net.httpserver.HttpServer stub = com.sun.net.httpserver.HttpServer
			.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
		stub.createContext("/predict/", ex -> {
			String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
			boolean worse = ex.getRequestURI().getPath().endsWith("/deterioration");
			if (worse) {
				bodies.add(body);
			}
			int n = json.readTree(body).get("rows").size();
			String scores = String.join(",", java.util.Collections.nCopies(n, worse ? "0.31" : "0.2"));
			byte[] out = ("{\"model\":\"x\",\"version\":\"2\",\"data\":\"synthea\",\"scores\":[" + scores + "]}")
				.getBytes(StandardCharsets.UTF_8);
			ex.getResponseHeaders().add("Content-Type", "application/json");
			ex.sendResponseHeaders(200, out.length);
			ex.getResponseBody().write(out);
			ex.close();
		});
		stub.start();
		try {
			var ml = new com.hospitalManagement.demo.models.MlClient("http://127.0.0.1:" + stub.getAddress().getPort(),
					"stub-secret-0123456789");
			var log = new com.hospitalManagement.demo.models.PredictionLog(jdbc, forecasts, json, clock, false, ml);
			log.run();
			log.run(); // a reading is asked about once
		}
		finally {
			stub.stop(0);
		}

		var rows = jdbc.queryForList("SELECT subject_id, mode, version FROM prediction WHERE model = 'deterioration-ml'"
				+ " AND subject_id IN (?, ?)", yesReading, noReading);
		assertThat(rows).hasSize(1);
		assertThat(rows.get(0).get("subject_id")).isEqualTo(yesReading);
		assertThat(rows.get(0).get("mode")).isEqualTo("SHADOW");
		String sent = String.join(" ", bodies);
		assertThat(sent).contains("\"resp_rate\":26", "\"age_band\":\"65-69\"")
			.doesNotContain("Tobi", "Ngozi", "Private note", yesReading.toString(), yes.getId().toString());

		// Two days after the reading, the outcome is filled in from the reading's time:
		// not admitted.
		jdbc.update("UPDATE vital_signs SET recorded_at = now() - interval '3 days' WHERE id = ?", yesReading);
		call(post("/api/admin/models/run"), adminToken, 200);
		assertThat(jdbc.queryForObject(
				"SELECT outcome FROM prediction WHERE model = 'deterioration-ml' AND subject_id = ?", Integer.class,
				yesReading))
			.isZero();
		JsonNode card = call(get("/api/admin/models"), adminToken, 200).get("models").get(1);
		assertThat(card.get("card").get("model").asString()).isEqualTo("deterioration-ml");
		assertThat(card.get("measured").asInt()).isPositive();
	}

}
