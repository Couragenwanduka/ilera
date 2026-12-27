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

	private final org.springframework.jdbc.core.JdbcTemplate jdbc;

	public CurrentUserService(org.springframework.jdbc.core.JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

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

	/** True when this patient may act for that one: it is them, or a family link they both agreed to. */
	public boolean actsFor(UUID me, UUID patientId) {
		return me.equals(patientId) || Boolean.TRUE.equals(jdbc.queryForObject(
				"SELECT EXISTS (SELECT 1 FROM family_link WHERE holder_id = ? AND member_id = ? AND status = 'ACTIVE')", Boolean.class,
				me, patientId));
	}

	/**
	 * For booking, the bill and following a stay: a patient may act for family who agreed to it.
	 * Results, notes and consents use requireAccessToPatient, which stays with the patient alone.
	 */
	public void requireSelfOrFamily(UUID patientId) {
		SignedInUser me = signedIn();
		if (me.getRole() == Role.PATIENT && !actsFor(me.getId(), patientId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN);
		}
	}

}
