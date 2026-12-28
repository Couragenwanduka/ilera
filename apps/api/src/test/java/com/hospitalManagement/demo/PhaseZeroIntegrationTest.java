package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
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

import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffService;

/**
 * Roles, patient-record access, the audit log and consent, end to end against Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PhaseZeroIntegrationTest {

	private static final String PASSWORD = "test-pass-1234";

	@Autowired
	MockMvc mvc;

	@Autowired
	PatientService patientService;

	@Autowired
	StaffService staffService;

	@Autowired
	JwtUtil jwtUtil;

	@Autowired
	JdbcTemplate jdbc;

	String run;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 8);
	}

	private Patient patient(String name) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(name);
		p.setLastName("Test");
		p.setEmail(name.toLowerCase() + "-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Next Of Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		return patientService.createPatient(p);
	}

	private String staffEmail(Role role) {
		String email = role.name().toLowerCase() + "-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff("T-" + role.name().charAt(0) + run, "Test", role.name(), role,
				"Test unit", email, "08000000002", PASSWORD));
		return email;
	}

	private String bearer(String email, Role role) {
		return "Bearer " + jwtUtil.generateToken(email, role.authority());
	}

	private String emailOf(String name) {
		return name.toLowerCase() + "-" + run + "@test.ilera.ng";
	}

	@Test
	void aPatientOpensOnlyTheirOwnRecord() throws Exception {
		Patient ada = patient("Ada");
		Patient bisi = patient("Bisi");
		String adaToken = bearer(emailOf("Ada"), Role.PATIENT);

		mvc.perform(get("/api/patients/" + ada.getId()).header("Authorization", adaToken)).andExpect(status().isOk());
		mvc.perform(get("/api/patients/" + bisi.getId()).header("Authorization", adaToken))
			.andExpect(status().isForbidden());

		// The refused attempt is in the audit log, against Bisi's record, with Ada as the
		// actor.
		Integer refused = jdbc.queryForObject(
				"SELECT count(*) FROM audit_event WHERE patient_id = ? AND actor_id = ? AND status = 403 AND action = 'VIEW'",
				Integer.class, bisi.getId(), ada.getId());
		assertThat(refused).isEqualTo(1);
	}

	@Test
	void nursesCanReadARecordButPharmacistsCannot() throws Exception {
		Patient ada = patient("Ada");
		String nurse = staffEmail(Role.NURSE);
		String pharmacist = staffEmail(Role.PHARMACIST);

		mvc.perform(get("/api/patients/" + ada.getId()).header("Authorization", bearer(nurse, Role.NURSE)))
			.andExpect(status().isOk());
		mvc.perform(get("/api/patients/" + ada.getId()).header("Authorization", bearer(pharmacist, Role.PHARMACIST)))
			.andExpect(status().isForbidden());
	}

	@Test
	void staffSignInAndTheSignInIsAudited() throws Exception {
		String nurse = staffEmail(Role.NURSE);
		mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + nurse + "\",\"password\":\"" + PASSWORD + "\"}"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.role").value("ROLE_NURSE"));

		Integer signIns = jdbc.queryForObject(
				"SELECT count(*) FROM audit_event a JOIN staff s ON s.id = a.actor_id "
						+ "WHERE a.action = 'SIGN_IN' AND a.status = 200 AND s.staff_number = ?",
				Integer.class, "T-N" + run);
		assertThat(signIns).isEqualTo(1);
	}

	@Test
	void theAuditLogCannotBeChanged() {
		jdbc.update("INSERT INTO audit_event (action, method, path, status) VALUES ('VIEW', 'GET', '/api/x', 200)");
		assertThatThrownBy(() -> jdbc.update("UPDATE audit_event SET status = 500"))
			.hasMessageContaining("cannot be changed");
		assertThatThrownBy(() -> jdbc.update("DELETE FROM audit_event")).hasMessageContaining("cannot be changed");
	}

	@Test
	void consentStartsAtNoAndOnlyThePatientChangesIt() throws Exception {
		Patient ada = patient("Ada");
		patient("Bisi");
		String adaToken = bearer(emailOf("Ada"), Role.PATIENT);
		String url = "/api/patients/" + ada.getId() + "/consents";
		String yes = "{\"kind\":\"MODEL_TRAINING\",\"granted\":true,\"wording\":\"2026-12\"}";

		mvc.perform(get(url).header("Authorization", adaToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[?(@.kind == 'MODEL_TRAINING')].granted").value(false));

		mvc.perform(post(url).header("Authorization", bearer(emailOf("Bisi"), Role.PATIENT))
			.contentType(MediaType.APPLICATION_JSON)
			.content(yes)).andExpect(status().isForbidden());
		mvc.perform(post(url).header("Authorization", bearer(staffEmail(Role.NURSE), Role.NURSE))
			.contentType(MediaType.APPLICATION_JSON)
			.content(yes)).andExpect(status().isForbidden());

		mvc.perform(post(url).header("Authorization", adaToken).contentType(MediaType.APPLICATION_JSON).content(yes))
			.andExpect(status().isCreated());
		mvc.perform(get(url).header("Authorization", adaToken))
			.andExpect(jsonPath("$[?(@.kind == 'MODEL_TRAINING')].granted").value(true))
			.andExpect(jsonPath("$[?(@.kind == 'REMINDERS')].granted").value(false));
	}

}
