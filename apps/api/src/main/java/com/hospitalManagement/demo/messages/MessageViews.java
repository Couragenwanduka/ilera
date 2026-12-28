package com.hospitalManagement.demo.messages;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class MessageViews {

	private MessageViews() {
	}

	public record Contact(UUID id, String name, String role, String sub) {
	}

	public record Last(String text, OffsetDateTime at, boolean mine) {
	}

	/** One line in the list of conversations. */
	public record Summary(UUID id, String kind, Contact with, Last last, int unread, UUID openCallId) {
	}

	/** A message, or a call shown in the conversation ("Missed video call"). */
	public record Item(String type, long id, UUID callId, boolean mine, String text, OffsetDateTime at, String callStatus,
			Boolean video, Integer seconds, Attachment attachment) {
	}

	/** A photo or PDF sent with a message. The file itself is fetched by id. */
	public record Attachment(UUID id, String name, String mime, int size) {
	}

	public record Thread(Summary conversation, List<Item> items) {
	}

	public record NewMessage(@NotBlank @Size(max = 4000) String text) {
	}

}
