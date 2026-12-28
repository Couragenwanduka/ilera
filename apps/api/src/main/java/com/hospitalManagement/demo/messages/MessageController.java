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

/**
 * Conversations for staff and patients. The rules on who may talk to whom are in
 * MessageService.
 */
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

	/** A photo or PDF (up to 5 MB), with an optional line of text. */
	@PostMapping(value = "/{id}/files", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public MessageViews.Item sendFile(@PathVariable UUID id,
			@org.springframework.web.bind.annotation.RequestParam("file") org.springframework.web.multipart.MultipartFile file,
			@org.springframework.web.bind.annotation.RequestParam(value = "text", required = false) String text)
			throws java.io.IOException {
		if (file.getSize() > MessageService.MAX_FILE) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
					"Files can be up to 5 MB.");
		}
		return service.sendFile(id, me(), text, file.getOriginalFilename(), file.getBytes());
	}

	/**
	 * The file. Images open in place; PDFs download. Served with nosniff and a sandbox so
	 * a file can never run as a page on this site.
	 */
	@GetMapping("/files/{attachmentId}")
	public org.springframework.http.ResponseEntity<byte[]> file(@PathVariable UUID attachmentId) {
		MessageService.File f = service.file(attachmentId, me());
		org.springframework.http.ContentDisposition how = (f.mime().startsWith("image/")
				? org.springframework.http.ContentDisposition.inline()
				: org.springframework.http.ContentDisposition.attachment())
			.filename(f.name(), java.nio.charset.StandardCharsets.UTF_8)
			.build();
		return org.springframework.http.ResponseEntity.ok()
			.contentType(org.springframework.http.MediaType.parseMediaType(f.mime()))
			.header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, how.toString())
			.header("X-Content-Type-Options", "nosniff")
			.header("Content-Security-Policy", "sandbox; default-src 'none'")
			.header(org.springframework.http.HttpHeaders.CACHE_CONTROL, "private, no-store")
			.body(f.bytes());
	}

	private UUID me() {
		return currentUser.signedIn().getId();
	}

}
