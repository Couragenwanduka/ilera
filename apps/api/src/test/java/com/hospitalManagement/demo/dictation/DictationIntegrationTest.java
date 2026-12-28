package com.hospitalManagement.demo.dictation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffService;
import com.sun.net.httpserver.HttpServer;

/** Dictation passes the audio through to a stand-in for the model service and back. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DictationIntegrationTest {

	static final AtomicReference<String> SEEN = new AtomicReference<>();

	static HttpServer ml;

	@DynamicPropertySource
	static void ml(DynamicPropertyRegistry r) throws IOException {
		ml = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		ml.createContext("/transcribe", ex -> {
			byte[] in = ex.getRequestBody().readAllBytes();
			SEEN.set(ex.getRequestHeaders().getFirst("X-Ml-Secret") + "|"
					+ ex.getRequestHeaders().getFirst("Content-Type") + "|" + new String(in, StandardCharsets.UTF_8));
			byte[] out = "{\"text\":\"Chest pain since morning.\",\"seconds\":3.5,\"language\":\"en\"}"
				.getBytes(StandardCharsets.UTF_8);
			ex.getResponseHeaders().set("Content-Type", "application/json");
			ex.sendResponseHeaders(200, out.length);
			ex.getResponseBody().write(out);
			ex.close();
		});
		ml.start();
		r.add("ml.url", () -> "http://127.0.0.1:" + ml.getAddress().getPort());
		r.add("ml.secret", () -> "test-ml-secret-0123456789");
	}

	@AfterAll
	static void stop() {
		ml.stop(0);
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	StaffService staffService;

	@Autowired
	JwtUtil jwt;

	@Test
	void aNurseGetsTheTextBackAndAPharmacistCannot() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 6);
		String doctor = staff(Role.NURSE, run);
		String out = mvc
			.perform(post("/api/dictation").header("Authorization", doctor)
				.contentType("audio/webm")
				.content("fake-audio".getBytes(StandardCharsets.UTF_8)))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(out).contains("Chest pain since morning.");
		assertThat(SEEN.get()).startsWith("test-ml-secret-0123456789|audio/webm").endsWith("|fake-audio");

		mvc.perform(post("/api/dictation").header("Authorization", doctor).contentType("text/plain").content("x"))
			.andExpect(status().isUnsupportedMediaType());
		mvc.perform(post("/api/dictation").header("Authorization", staff(Role.PHARMACIST, run))
			.contentType("audio/webm")
			.content("x")).andExpect(status().isForbidden());
	}

	private String staff(Role role, String run) {
		String email = role.name().toLowerCase() + "-d" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff(role.name().charAt(0) + "D-" + run, "Test", role.name(), role,
				"Unit", email, "08000000011", "test-pass-1234"));
		return "Bearer " + jwt.generateToken(email, role.authority());
	}

}
