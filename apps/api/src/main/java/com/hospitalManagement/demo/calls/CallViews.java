package com.hospitalManagement.demo.calls;

import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.messages.MessageViews.Contact;

public final class CallViews {

	private CallViews() {
	}

	public record Call(UUID id, String status, boolean video, boolean startedByMe, Contact with, UUID conversationId,
			UUID appointmentId, OffsetDateTime createdAt, OffsetDateTime answeredAt, OffsetDateTime endedAt,
			About about, List<Guest> guests, boolean guest) {
	}

	/** Someone asked into the call after it started. */
	public record Guest(UUID id, String name, String role, String status) {
	}

	public record Invite(@jakarta.validation.constraints.NotNull UUID userId) {
	}

	/** The patient a call is about. */
	public record About(UUID patientId, String name, String hospitalNumber, String setBy) {
	}

	public record SetAbout(UUID patientId) {
	}

	public record NewNote(
			@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 2000) String body,
			boolean toRecord) {
	}

	public record Note(UUID id, String body, boolean toRecord, String by, boolean mine, OffsetDateTime at) {
	}

	public enum Part {

		ALLERGIES, MEDICINES, VITALS, RESULTS, STAYS

	}

	public record NewShare(@jakarta.validation.constraints.NotNull Part part) {
	}

	/** What is on show in the call: one part of the patient's record, as plain lines. */
	public record Shared(UUID patientId, Part part, String title, List<String> lines, String by, boolean mine,
			OffsetDateTime at) {
	}

	public record Start(UUID conversationId, boolean video) {
	}

	public record LetIn(boolean video) {
	}

	/**
	 * One of the doctor's visits today, and whether the patient is in the waiting room.
	 */
	public record OnlineVisit(UUID appointmentId, LocalTime time, Contact patient, String reason, String status,
			boolean waiting, Call call) {
	}

	/** What the patient's waiting room sees each time it checks in. */
	public record Waiting(UUID appointmentId, String doctor, LocalTime time, Call call) {
	}

}
