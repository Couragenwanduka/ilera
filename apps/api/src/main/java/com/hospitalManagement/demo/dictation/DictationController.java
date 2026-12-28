package com.hospitalManagement.demo.dictation;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.models.MlClient;

import tools.jackson.databind.JsonNode;

/**
 * Dictated notes: a doctor or nurse records their own voice in the browser and gets the
 * text back to check and edit. The audio goes to Whisper in the model service on our own
 * server, English only, and neither service keeps it. Nothing here is stored or tied to a
 * patient; the person saves the text where they were typing.
 */
@RestController
public class DictationController {

	static final int MAX_BYTES = 10 * 1024 * 1024;

	private final String url;

	private final String secret;

	private final RestClient http;

	public DictationController(@Value("${ml.url:}") String url, @Value("${ml.secret:}") String secret) {
		this.url = url == null ? "" : url.trim();
		this.secret = secret == null ? "" : secret.trim();
		SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
		timeouts.setConnectTimeout(2_000);
		// Whisper on a CPU takes about as long as the recording.
		timeouts.setReadTimeout(180_000);
		this.http = RestClient.builder()
			.baseUrl(this.url.isEmpty() ? "http://localhost" : this.url)
			.requestFactory(timeouts)
			.defaultHeader(MlClient.SECRET_HEADER, this.secret)
			.build();
	}

	public record Text(String text, double seconds) {
	}

	@PostMapping(value = "/api/dictation")
	public Text dictate(@RequestHeader(value = "Content-Type", required = false) String type,
			@RequestBody(required = false) byte[] audio) {
		if (url.isEmpty() || secret.length() < 16) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
					"Dictation is not set up on this server.");
		}
		if (type == null || !type.startsWith("audio/")) {
			throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Send the recording as audio.");
		}
		if (audio == null || audio.length == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The recording is empty.");
		}
		if (audio.length > MAX_BYTES) {
			throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
					"That recording is too long. Keep each one under 10 minutes.");
		}
		try {
			JsonNode out = http.post()
				.uri("/transcribe")
				.contentType(MediaType.parseMediaType(type))
				.body(audio)
				.retrieve()
				.body(JsonNode.class);
			if (out == null || !out.path("text").isString()) {
				throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The speech service sent a bad answer.");
			}
			return new Text(out.path("text").asString(), out.path("seconds").asDouble());
		}
		catch (HttpClientErrorException e) {
			throw new ResponseStatusException(e.getStatusCode(),
					detail(e.getResponseBodyAs(JsonNode.class), "We could not read that recording. Try again."));
		}
		catch (HttpServerErrorException e) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
					detail(e.getResponseBodyAs(JsonNode.class), "The speech service is not answering. Type the note."));
		}
		catch (RestClientException e) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
					"The speech service is not answering. Type the note.");
		}
	}

	private static String detail(JsonNode body, String fallback) {
		return body != null && body.path("detail").isString() ? body.path("detail").asString() : fallback;
	}

}
