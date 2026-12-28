package com.hospitalManagement.demo.audit;

import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Writes the audit log. Rows are never changed: the database refuses UPDATE and DELETE on
 * audit_event. Keep personal details out of every column; ids are enough.
 */
@Service
public class AuditService {

	public record Entry(UUID actorId, String actorRole, String action, String method, String path, UUID patientId,
			int status, String ip) {
	}

	private final JdbcTemplate jdbc;

	public AuditService(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public void record(Entry e) {
		jdbc.update(
				"INSERT INTO audit_event (actor_id, actor_role, action, method, path, patient_id, status, ip) "
						+ "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
				e.actorId(), e.actorRole(), e.action(), e.method(), e.path(), e.patientId(), e.status(), e.ip());
	}

	/**
	 * What a request did, in words an auditor reads: VIEW, CREATE, UPDATE, DELETE or
	 * SIGN_IN.
	 */
	static String actionFor(String method, String path) {
		if ("POST".equals(method) && ("/api/auth/login".equals(path) || "/api/auth/staff-login".equals(path))) {
			return "SIGN_IN";
		}
		return switch (method) {
			case "GET", "HEAD" -> "VIEW";
			case "POST" -> "CREATE";
			case "PUT", "PATCH" -> "UPDATE";
			case "DELETE" -> "DELETE";
			default -> method;
		};
	}

}
