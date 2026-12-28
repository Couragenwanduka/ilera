package com.hospitalManagement.demo.sms;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;

/** The request BulkSMS Nigeria gets, against a stand-in on this machine. */
class BulkSmsNigeriaTest {

	private HttpServer server;

	private final AtomicReference<String> seen = new AtomicReference<>();

	private final AtomicReference<String> auth = new AtomicReference<>();

	private String start(int status, String answer) throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/sms", ex -> {
			seen.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
			auth.set(ex.getRequestHeaders().getFirst("Authorization"));
			byte[] out = answer.getBytes(StandardCharsets.UTF_8);
			ex.sendResponseHeaders(status, out.length);
			ex.getResponseBody().write(out);
			ex.close();
		});
		server.start();
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	@AfterEach
	void stop() {
		if (server != null) {
			server.stop(0);
		}
	}

	@Test
	void sendsOneMessageAndReturnsTheProviderId() throws IOException {
		String base = start(200, "{\"status\":\"success\",\"data\":{\"message_id\":\"abc-1\"}}");
		var sms = new BulkSmsNigeria(true, "test-token", "Ilera", true, base);
		assertThat(sms.send("+2348031234567", "Hello", "REF-1")).isEqualTo("abc-1");
		assertThat(auth.get()).isEqualTo("Bearer test-token");
		assertThat(seen.get()).contains("\"to\":\"2348031234567\"", "\"from\":\"Ilera\"",
				"\"gateway\":\"direct-refund\"", "\"customer_reference\":\"REF-1\"");
	}

	@Test
	void saysSoWhenTheAccountIsOutOfCredit() throws IOException {
		String base = start(402, "{\"status\":\"error\"}");
		var sms = new BulkSmsNigeria(true, "test-token", "Ilera", true, base);
		assertThatThrownBy(() -> sms.send("+2348031234567", "Hello", "REF-2")).hasMessageContaining("no credit");
	}

	@Test
	void isOffWithoutATokenAndUsesTheSandboxByDefault() {
		assertThat(new BulkSmsNigeria(true, "", "Ilera", true, "").enabled()).isFalse();
		assertThat(new BulkSmsNigeria(false, "t", "Ilera", true, "").enabled()).isFalse();
		assertThat(BulkSmsNigeria.SANDBOX).contains("/sandbox/");
	}

}
