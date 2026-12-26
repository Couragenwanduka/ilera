package com.hospitalManagement.demo.messages;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.security.CurrentUserService;

import jakarta.validation.Valid;

/** Conversations for staff and patients. The rules on who may talk to whom are in MessageService. */
@RestController
@RequestMapping("/api/messages")
public class MessageController {

	private final MessageService service;

	private final CurrentUserService currentUser;

	public MessageController(MessageService service, CurrentUserService currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<MessageViews.Summary> mine() {
		return service.mine(me());
	}

	@GetMapping("/unread")
	public Map<String, Integer> unread() {
		return Map.of("count", service.unread(me()));
	}

	@GetMapping("/contacts")
	public List<MessageViews.Contact> contacts() {
		return service.contacts(me());
	}

	@PostMapping("/with/{userId}")
	public MessageViews.Summary with(@PathVariable UUID userId) {
		return service.with(me(), userId);
	}

	@GetMapping("/{id}")
	public MessageViews.Thread thread(@PathVariable UUID id) {
		return service.thread(id, me());
	}

	@PostMapping("/{id}")
	@ResponseStatus(HttpStatus.CREATED)
	public MessageViews.Item send(@PathVariable UUID id, @Valid @RequestBody MessageViews.NewMessage m) {
		return service.send(id, me(), m.text());
	}

	private UUID me() {
		return currentUser.signedIn().getId();
	}

}
