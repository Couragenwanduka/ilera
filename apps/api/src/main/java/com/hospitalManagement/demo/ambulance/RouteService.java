package com.hospitalManagement.demo.ambulance;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.maps.GoogleMaps;

/**
 * The road from the pickup to where the van is going: distance and drive time from
 * Google, kept on the job and worked out again when either end changes. A map problem
 * never stops a job; the screen says what is missing and the crew drives on the caller's
 * words.
 */
@Service
public class RouteService {

	public static final String THIS_HOSPITAL = "This hospital";

	/**
	 * @param problem why there is no distance, in words for the screen; null when there
	 * is one
	 * @param directions a Google Maps link that opens turn-by-turn directions on a phone
	 */
	public record RouteView(Double km, Integer minutes, OffsetDateTime workedOutAt, String problem, String directions) {
	}

	public record MapConfig(String browserKey, Double hospitalLat, Double hospitalLng) {
	}

	private final JdbcTemplate jdbc;

	private final GoogleMaps maps;

	private final Clock clock;

	public RouteService(JdbcTemplate jdbc, GoogleMaps maps, Clock clock) {
		this.jdbc = jdbc;
		this.maps = maps;
		this.clock = clock;
	}

	public MapConfig config() {
		GoogleMaps.Place h = maps.hospital();
		return new MapConfig(maps.browserKey(), h == null ? null : h.lat(), h == null ? null : h.lng());
	}

	public RouteView route(UUID jobId) {
		List<Map<String, Object>> rows = jdbc.queryForList(
				"""
						SELECT latitude, longitude, location_text, destination, route_meters, route_seconds, route_from, route_to, route_at
						FROM ambulance_job WHERE id = ?
						""",
				jobId);
		if (rows.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job.");
		}
		Map<String, Object> j = rows.get(0);
		GoogleMaps.Place from = new GoogleMaps.Place((Double) j.get("latitude"), (Double) j.get("longitude"),
				(String) j.get("location_text"));
		String destination = (String) j.get("destination");
		GoogleMaps.Place to = THIS_HOSPITAL.equals(destination) ? maps.hospital()
				: new GoogleMaps.Place(null, null, destination);
		String link = directions(from, to);
		if (!from.known()) {
			return new RouteView(null, null, null, "No pickup place yet.", null);
		}
		if (to == null) {
			return new RouteView(null, null, null,
					"The hospital's place is not set (HOSPITAL_LATITUDE and HOSPITAL_LONGITUDE).", link);
		}
		if (from.key().equals(j.get("route_from")) && to.key().equals(j.get("route_to"))
				&& j.get("route_meters") != null) {
			return view((Integer) j.get("route_meters"), (Integer) j.get("route_seconds"),
					((java.sql.Timestamp) j.get("route_at")).toInstant().atOffset(java.time.ZoneOffset.UTC), link);
		}
		if (!maps.routesOn()) {
			return new RouteView(null, null, null, "The map service is not set up (GOOGLE_MAPS_SERVER_KEY).", link);
		}
		GoogleMaps.Route r;
		try {
			r = maps.route(from, to);
		}
		catch (GoogleMaps.MapsFailure e) {
			return new RouteView(null, null, null, e.getMessage(), link);
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update("""
				UPDATE ambulance_job SET route_meters = ?, route_seconds = ?, route_from = ?, route_to = ?, route_at = ?
				WHERE id = ?
				""", r.meters(), r.seconds(), cut(from.key()), cut(to.key()), now, jobId);
		return view(r.meters(), r.seconds(), now, link);
	}

	private static RouteView view(int meters, int seconds, OffsetDateTime at, String link) {
		return new RouteView(Math.round(meters / 100.0) / 10.0, Math.max(1, Math.round(seconds / 60f)), at, null, link);
	}

	/** Opens directions in Google Maps on a phone. Needs no key. */
	static String directions(GoogleMaps.Place from, GoogleMaps.Place to) {
		if (to == null || !to.known()) {
			return null;
		}
		String url = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + enc(to);
		return from.known() ? url + "&origin=" + enc(from) : url;
	}

	private static String enc(GoogleMaps.Place p) {
		String v = p.lat() != null && p.lng() != null ? p.key() : p.address().trim() + ", Nigeria";
		return URLEncoder.encode(v, StandardCharsets.UTF_8);
	}

	private static String cut(String s) {
		return s.length() > 200 ? s.substring(0, 200) : s;
	}

}
