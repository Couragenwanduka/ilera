package com.hospitalManagement.demo.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.hospitalManagement.demo.utils.EmailSender;
import com.hospitalManagement.demo.utils.EncryptService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * "Forgot password": the same answer for any email, a link that works once, then the new
 * password signs in.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PasswordResetIntegrationTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	ObjectMapper json;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	EncryptService encrypt;

	@MockitoBean
	EmailSender email;

	private int send(String path, Object body) throws Exception {
		return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
			.andReturn()
			.getResponse()
			.getStatus();
	}

	@Test
	void aPatientResetsTheirPasswordWithALinkThatWorksOnce() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 6);
		String address = "reset-" + run + "@test.ilera.ng";
		Map<String, Object> m = new HashMap<>(
				Map.of("firstName", "Remi", "lastName", "Reset" + run, "email", address, "password", "first-pass-123",
						"phoneNumber", "08000000004", "address", "3 Test Road", "dateOfBirth", "1990-01-01", "gender",
						"FEMALE", "emergencyContactName", "Tola", "emergencyContactPhone", "08000000005"));
		m.put("emergencyContactRelationship", "Sister");
		m.put("reminders", false);
		assertThat(send("/api/auth/sign-up", m)).isEqualTo(201);

		// No account and an account get the same answer; only the account gets an email.
		assertThat(send("/api/auth/password-reset", Map.of("email", "nobody-" + run + "@test.ilera.ng")))
			.isEqualTo(202);
		assertThat(send("/api/auth/password-reset", Map.of("email", address.toUpperCase()))).isEqualTo(202);
		ArgumentCaptor<String> to = ArgumentCaptor.forClass(String.class);
		ArgumentCaptor<String> iv = ArgumentCaptor.forClass(String.class);
		ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
		verify(email, timeout(5000)).sendToStored(to.capture(), iv.capture(), eq("Reset your Ìlera password"),
				body.capture());
		// The stored address is what is handed over, and it decrypts to the real one.
		assertThat(to.getValue()).isNotEqualTo(address);
		assertThat(encrypt.decrypt(to.getValue(), Base64.getDecoder().decode(iv.getValue()))).isEqualTo(address);
		String token = body.getValue().replaceAll("(?s).*/reset-password#([A-Za-z0-9_-]+).*", "$1");
		assertThat(token).hasSize(43);
		// Only the hash is kept.
		assertThat(
				jdbc.queryForObject("SELECT count(*) FROM password_reset WHERE token_hash = ?", Integer.class, token))
			.isZero();

		assertThat(send("/api/auth/password-reset/confirm", Map.of("token", token, "password", "short")))
			.isEqualTo(400);
		assertThat(
				send("/api/auth/password-reset/confirm", Map.of("token", "x" + token, "password", "second-pass-123")))
			.isEqualTo(410);
		assertThat(send("/api/auth/password-reset/confirm", Map.of("token", token, "password", "second-pass-123")))
			.isEqualTo(204);
		assertThat(send("/api/auth/password-reset/confirm", Map.of("token", token, "password", "third-pass-1234")))
			.isEqualTo(410);

		assertThat(send("/api/auth/login", Map.of("email", address, "password", "first-pass-123"))).isEqualTo(401);
		String out = mvc
			.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("email", address, "password", "second-pass-123"))))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		JsonNode signedIn = json.readTree(out);
		assertThat(signedIn.get("role").asString()).isEqualTo("ROLE_PATIENT");

		// At most three links an hour for one account.
		for (int i = 0; i < 4; i++) {
			send("/api/auth/password-reset", Map.of("email", address));
		}
		assertThat(jdbc.queryForObject(
				"SELECT count(*) FROM password_reset r JOIN patients p ON p.id = r.patient_id WHERE p.last_name = ?",
				Integer.class, "Reset" + run))
			.isEqualTo(3);
		verify(email, never()).sendEmail(anyString(), anyString(), anyString());
	}

}
