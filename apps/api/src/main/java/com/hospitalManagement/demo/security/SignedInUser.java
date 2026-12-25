package com.hospitalManagement.demo.security;

import java.util.List;
import java.util.UUID;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

/** The Spring Security user, plus the id, name and role the rest of the API needs. */
public class SignedInUser extends User {

	/** Request attribute that holds the signed-in user, for the audit log. */
	public static final String REQUEST_ATTRIBUTE = "ilera.signedInUser";

	private final UUID id;

	private final String firstName;

	private final String lastName;

	private final Role role;

	public SignedInUser(String email, String passwordHash, UUID id, String firstName, String lastName, Role role) {
		super(email, passwordHash, List.of(new SimpleGrantedAuthority(role.authority())));
		this.id = id;
		this.firstName = firstName;
		this.lastName = lastName;
		this.role = role;
	}

	public UUID getId() {
		return id;
	}

	public Role getRole() {
		return role;
	}

	public CurrentUser toCurrentUser() {
		return new CurrentUser(id, firstName, lastName, role.authority());
	}

}
