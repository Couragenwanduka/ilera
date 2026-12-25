package com.hospitalManagement.demo.security;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Who sent the request. JwtFilter has already loaded them, so this does not touch the database. */
@Service
public class CurrentUserService {

	public SignedInUser signedIn() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		if (auth != null && auth.getPrincipal() instanceof SignedInUser user) {
			return user;
		}
		throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
	}

	public CurrentUser get() {
		return signedIn().toCurrentUser();
	}

	/**
	 * Stops a patient from opening another patient's record. Admins and clinical staff may
	 * open any record; every request is written to the audit log either way.
	 */
	public void requireAccessToPatient(UUID patientId) {
		SignedInUser me = signedIn();
		boolean allowed = switch (me.getRole()) {
			case PATIENT -> me.getId().equals(patientId);
			case ADMIN, DOCTOR, NURSE -> true;
			default -> false;
		};
		if (!allowed) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN);
		}
	}

}
