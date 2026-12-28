package com.hospitalManagement.demo.maps;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Google Maps for the ambulance screens. Two keys: the server key
 * (GOOGLE_MAPS_SERVER_KEY) asks the Routes API for road distance and drive time and never
 * leaves the API; the browser key (GOOGLE_MAPS_BROWSER_KEY) draws the map image and must
 * be limited to the staff app's address in the Google Cloud console. Off while the keys
 * are empty. The hospital's own place (HOSPITAL_LATITUDE, HOSPITAL_LONGITUDE) is where
 * "This hospital" is.
 */
@Component
public class GoogleMaps {

	/** One end of a route: a pin, or failing that the words someone typed. */
	public record Place(Double lat, Double lng, String address) {

		public boolean known() {
			return (lat != null && lng != null) || (address != null && !address.isBlank());
		}

		/** What the route was worked out from, to tell when it needs doing again. */
		public String key() {
			return lat != null && lng != null ? String.format(java.util.Locale.ROOT, "%.5f,%.5f", lat, lng)
					: address.trim();
		}

	}

	public record Route(int meters, int seconds) {
	}

	public static class MapsFailure extends RuntimeException {

		public MapsFailure(String message) {
			super(message);
		}

	}

	private final String serverKey;

	private final String browserKey;

	private final Double hospitalLat;

	private final Double hospitalLng;

	private final String routesUrl;

	private final HttpClient http = HttpClient.newBuilder()
		.connectTimeout(Duration.ofSeconds(5))
		.followRedirects(HttpClient.Redirect.NEVER)
		.build();

	private final ObjectMapper json = new ObjectMapper();

	public GoogleMaps(@Value("${maps.server-key:}") String serverKey, @Value("${maps.browser-key:}") String browserKey,
			@Value("${hospital.latitude:}") String hospitalLat, @Value("${hospital.longitude:}") String hospitalLng,
			@Value("${maps.routes-url:https://routes.googleapis.com/directions/v2:computeRoutes}") String routesUrl) {
		this.serverKey = serverKey == null ? "" : serverKey.trim();
		this.browserKey = browserKey == null ? "" : browserKey.trim();
		this.hospitalLat = coordinate(hospitalLat, 90, "HOSPITAL_LATITUDE");
		this.hospitalLng = coordinate(hospitalLng, 180, "HOSPITAL_LONGITUDE");
		this.routesUrl = routesUrl;
	}

	private static Double coordinate(String raw, double max, String name) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		double v;
		try {
			v = Double.parseDouble(raw.trim());
		}
		catch (NumberFormatException e) {
			throw new IllegalStateException(name + " must be a number, like 6.4413.");
		}
		if (Math.abs(v) > max) {
			throw new IllegalStateException(name + " is out of range.");
		}
		return v;
	}

	public boolean routesOn() {
		return !serverKey.isEmpty();
	}

	/** The browser key, for the map image. Null when there is none. */
	public String browserKey() {
		return browserKey.isEmpty() ? null : browserKey;
	}

	/** The hospital's pin, or null when it is not set. */
	public Place hospital() {
		return hospitalLat == null || hospitalLng == null ? null : new Place(hospitalLat, hospitalLng, null);
	}

	/** Road distance and drive time now, with traffic. */
	public Route route(Place from, Place to) {
		if (!routesOn()) {
			throw new MapsFailure("The map service is not set up.");
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("origin", waypoint(from));
		body.put("destination", waypoint(to));
		body.put("travelMode", "DRIVE");
		body.put("routingPreference", "TRAFFIC_AWARE");
		body.put("regionCode", "NG");
		HttpRequest req = HttpRequest.newBuilder(URI.create(routesUrl))
			.timeout(Duration.ofSeconds(10))
			.header("Content-Type", "application/json")
			.header("X-Goog-Api-Key", serverKey)
			.header("X-Goog-FieldMask", "routes.distanceMeters,routes.duration")
			.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
			.build();
		HttpResponse<String> res;
		try {
			res = http.send(req, HttpResponse.BodyHandlers.ofString());
		}
		catch (IOException e) {
			throw new MapsFailure("We could not reach the map service.");
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new MapsFailure("Working out the route was interrupted.");
		}
		if (res.statusCode() != 200) {
			throw new MapsFailure(res.statusCode() == 403 ? "The map service refused the key."
					: "The map service could not work out a route.");
		}
		JsonNode route;
		try {
			route = json.readTree(res.body()).path("routes").path(0);
		}
		catch (RuntimeException e) {
			throw new MapsFailure("The map service sent an answer we could not read.");
		}
		if (route.isMissingNode() || !route.path("distanceMeters").isNumber()) {
			throw new MapsFailure("No road route was found between those places.");
		}
		String d = route.path("duration").asString("0s");
		return new Route(route.path("distanceMeters").asInt(), Integer.parseInt(d.replace("s", "").split("\\.")[0]));
	}

	private static Map<String, Object> waypoint(Place p) {
		if (p.lat() != null && p.lng() != null) {
			return Map.of("location", Map.of("latLng", Map.of("latitude", p.lat(), "longitude", p.lng())));
		}
		return Map.of("address", p.address().trim() + ", Nigeria");
	}

}
