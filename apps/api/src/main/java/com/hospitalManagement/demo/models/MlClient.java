package com.hospitalManagement.demo.models;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import tools.jackson.databind.JsonNode;

/**
 * Talks to the model service (apps/ml). It only ever receives features: numbers and
 * categories, never ids, names or dates. Off unless ML_URL and ML_SECRET are both set;
 * when it is off or down, nothing else changes.
 */
@Component
public class MlClient {

	private static final Logger log = LoggerFactory.getLogger(MlClient.class);

	public static final String SECRET_HEADER = "X-Ml-Secret";

	private final String url;

	private final String secret;

	private final RestClient http;

	public MlClient(@Value("${ml.url:}") String url, @Value("${ml.secret:}") String secret) {
		this.url = url == null ? "" : url.trim();
		this.secret = secret == null ? "" : secret.trim();
		SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
		timeouts.setConnectTimeout(2_000);
		timeouts.setReadTimeout(10_000);
		this.http = RestClient.builder()
			.baseUrl(this.url.isEmpty() ? "http://localhost" : this.url)
			.requestFactory(timeouts)
			.defaultHeader(SECRET_HEADER, this.secret)
			.build();
	}

	public boolean enabled() {
		return !url.isEmpty() && secret.length() >= 16;
	}

	/**
	 * The shadow model's answer: which version, what data it learnt from, one chance per
	 * row.
	 */
	public record Scores(String model, String version, String data, List<Double> scores) {
	}

	/** Null when the service is off, down, or has no model. */
	public Scores missed(List<Map<String, Object>> rows) {
		return score("/predict/missed", rows);
	}

	/** Null when the service is off, down, or has no model. */
	public Scores deterioration(List<Map<String, Object>> rows) {
		return score("/predict/deterioration", rows);
	}

	private Scores score(String path, List<Map<String, Object>> rows) {
		if (!enabled()) {
			return null;
		}
		try {
			JsonNode out = http.post()
				.uri(path)
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("rows", rows))
				.retrieve()
				.body(JsonNode.class);
			if (out == null || !out.path("scores").isArray() || out.path("scores").size() != rows.size()) {
				log.warn("Model service sent an answer of the wrong shape");
				return null;
			}
			List<Double> scores = new java.util.ArrayList<>();
			out.path("scores").forEach((s) -> scores.add(s.asDouble()));
			return new Scores(out.path("model").asString(), out.path("version").asString(), out.path("data").asString(),
					scores);
		}
		catch (RestClientException e) {
			log.warn("Model service did not answer: {}", e.getMessage());
			return null;
		}
	}

	/** One loaded model: its version, what it learnt from, and its test numbers. */
	public record Loaded(String version, String data, Map<String, Double> metrics) {
	}

	/**
	 * What the model service has loaded, for the admin's Models page. state: OFF, DOWN or
	 * UP.
	 */
	public record Status(String state, Loaded missed, Loaded deterioration) {
	}

	public Status status() {
		if (!enabled()) {
			return new Status("OFF", null, null);
		}
		try {
			JsonNode out = http.get().uri("/models").retrieve().body(JsonNode.class);
			return out == null ? new Status("DOWN", null, null)
					: new Status("UP", loaded(out.path("missed")), loaded(out.path("deterioration")));
		}
		catch (RestClientException e) {
			return new Status("DOWN", null, null);
		}
	}

	private static Loaded loaded(JsonNode m) {
		if (m == null || m.isNull() || m.isMissingNode()) {
			return null;
		}
		Map<String, Double> metrics = new java.util.LinkedHashMap<>();
		for (String k : List.of("brier", "ruleBrier", "auc", "news2Auc", "testAdmitted")) {
			Double v = number(m.path(k));
			if (v != null) {
				metrics.put(k, v);
			}
		}
		return new Loaded(m.path("version").asString(), m.path("data").asString(), metrics);
	}

	private static Double number(JsonNode n) {
		return n == null || !n.isNumber() ? null : n.asDouble();
	}

}
