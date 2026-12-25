package com.hospitalManagement.demo.auth;

import java.util.UUID;

/** What the staff app sends, and what it gets back: the token plus who they are. */
public final class StaffLogin {

	private StaffLogin() {
	}

	public record Request(String staffNumber, String pin) {
	}

	public record StaffMember(UUID id, String firstName, String lastName, String role, String staffNumber,
			String unit) {
	}

	public record Response(String token, String role, StaffMember staff) {
	}

}
