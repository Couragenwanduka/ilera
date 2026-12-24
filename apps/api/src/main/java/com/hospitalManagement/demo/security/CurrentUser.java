package com.hospitalManagement.demo.security;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnore;

/** The signed-in person, as the apps need them. Role is ROLE_PATIENT, ROLE_DOCTOR or ROLE_ADMIN. */
public record CurrentUser(UUID id, String firstName, String lastName, String role) {

	@JsonIgnore
	public boolean isPatient() {
		return "ROLE_PATIENT".equals(role);
	}

}
