package com.hospitalManagement.demo.maps;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;

/** The Routes API call, against a stand-in on this machine. */
class GoogleMapsTest {

	private HttpServer server;

	private final AtomicReference<String> body = new AtomicReference<>();

	private final AtomicReference<String> key = new AtomicReference<>();

	private String start(int status, String answer) throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/routes", ex -> {
			body.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
			key.set(ex.getRequestHeaders().getFirst("X-Goog-Api-Key"));
			byte[] out = answer.getBytes(StandardCharsets.UTF_8);
			ex.sendResponseHeaders(status, out.length);
			ex.getResponseBody().write(out);
			ex.close();
		});
		server.start();
		return "http://127.0.0.1:" + server.getAddress().getPort() + "/routes";
	}

	@AfterEach
	void stop() {
		if (server != null) {
			server.stop(0);
		}
	}

	@Test
	void asksForADrivingRouteFromThePinAndReadsDistanceAndTime() throws IOException {
		String url = start(200, "{\"routes\":[{\"distanceMeters\":12345,\"duration\":\"1520s\"}]}");
		var maps = new GoogleMaps("server-test-key", "", "6.45", "3.39", url);
		var r = maps.route(new GoogleMaps.Place(6.5, 3.35, null), maps.hospital());
		assertThat(r).isEqualTo(new GoogleMaps.Route(12345, 1520));
		assertThat(key.get()).isEqualTo("server-test-key");
		assertThat(body.get()).contains("\"travelMode\":\"DRIVE\"", "\"latitude\":6.5", "\"latitude\":6.45");
	}

	@Test
	void usesTheTypedAddressWhenThereIsNoPin() throws IOException {
		String url = start(200, "{\"routes\":[{\"distanceMeters\":800,\"duration\":\"120s\"}]}");
		var maps = new GoogleMaps("k", "", "6.45", "3.39", url);
		maps.route(new GoogleMaps.Place(null, null, "12 Allen Avenue, Ikeja"), maps.hospital());
		assertThat(body.get()).contains("\"address\":\"12 Allen Avenue, Ikeja, Nigeria\"");
	}

	@Test
	void saysSoWhenTheKeyIsRefusedOrThereIsNoRoute() throws IOException {
		String url = start(403, "{}");
		var maps = new GoogleMaps("k", "", "6.45", "3.39", url);
		assertThatThrownBy(() -> maps.route(new GoogleMaps.Place(6.5, 3.35, null), maps.hospital()))
			.hasMessageContaining("refused the key");
	}

	@Test
	void isOffWithoutKeysAndRefusesABadHospitalPlace() {
		var maps = new GoogleMaps("", "", "", "", "http://127.0.0.1:1");
		assertThat(maps.routesOn()).isFalse();
		assertThat(maps.browserKey()).isNull();
		assertThat(maps.hospital()).isNull();
		assertThatThrownBy(() -> new GoogleMaps("", "", "north", "3.39", "x"))
			.hasMessageContaining("HOSPITAL_LATITUDE");
	}

}
