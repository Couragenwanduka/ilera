package com.hospitalManagement.demo.security;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnore;

/**
 * The signed-in person, as the apps need them. Role is ROLE_ plus a {@link Role} name.
 */
public record CurrentUser(UUID id, String firstName, String lastName, String role) {

	@JsonIgnore
	public boolean isPatient() {
		return Role.PATIENT.authority().equals(role);
	}

}
