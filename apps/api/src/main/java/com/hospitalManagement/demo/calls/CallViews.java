package com.hospitalManagement.demo.calls;

import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.UUID;

import com.hospitalManagement.demo.messages.MessageViews.Contact;

public final class CallViews {

	private CallViews() {
	}

	public record Call(UUID id, String status, boolean video, boolean startedByMe, Contact with, UUID conversationId,
			UUID appointmentId, OffsetDateTime createdAt, OffsetDateTime answeredAt, OffsetDateTime endedAt) {
	}

	public record Start(UUID conversationId, boolean video) {
	}

	public record LetIn(boolean video) {
	}

	/** One of the doctor's visits today, and whether the patient is in the waiting room. */
	public record OnlineVisit(UUID appointmentId, LocalTime time, Contact patient, String reason, String status,
			boolean waiting, Call call) {
	}

	/** What the patient's waiting room sees each time it checks in. */
	public record Waiting(UUID appointmentId, String doctor, LocalTime time, Call call) {
	}

}
