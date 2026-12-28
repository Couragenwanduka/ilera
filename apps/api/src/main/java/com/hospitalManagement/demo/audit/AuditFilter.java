package com.hospitalManagement.demo.audit;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Logs every /api request, including ones Spring Security turns away. It runs before the
 * security filters, so it sees the final status; the actor comes from a request attribute
 * that JwtFilter or the login endpoint sets. The query string is not stored: it can hold
 * names or phone numbers.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AuditFilter extends OncePerRequestFilter {

	private static final Logger log = LoggerFactory.getLogger(AuditFilter.class);

	private static final String UUID_RE = "([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})";

	/**
	 * Paths that name a patient: /api/patients/{id}/... and
	 * /api/appointments/patient/{id}.
	 */
	private static final Pattern PATIENT_PATH = Pattern
		.compile("^/api/(?:patients|appointments/patient)/" + UUID_RE + "(?:/.*)?$");

	/**
	 * Request attribute a controller sets when the path does not name the patient (e.g.
	 * /api/visits/{id}).
	 */
	public static final String PATIENT_ATTRIBUTE = "ilera.auditPatient";

	private final AuditService auditService;

	public AuditFilter(AuditService auditService) {
		this.auditService = auditService;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith("/api/") || "OPTIONS".equals(request.getMethod());
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		try {
			chain.doFilter(request, response);
		}
		finally {
			write(request, response.getStatus());
		}
	}

	private void write(HttpServletRequest request, int status) {
		String path = request.getRequestURI();
		UUID actorId = null;
		String actorRole = null;
		if (request.getAttribute(SignedInUser.REQUEST_ATTRIBUTE) instanceof SignedInUser user) {
			actorId = user.getId();
			actorRole = user.getRole().name();
		}
		try {
			auditService.record(new AuditService.Entry(actorId, actorRole,
					AuditService.actionFor(request.getMethod(), path), request.getMethod(), truncate(path),
					request.getAttribute(PATIENT_ATTRIBUTE) instanceof UUID marked ? marked : patientIdIn(path), status,
					request.getRemoteAddr()));
		}
		catch (RuntimeException e) {
			// A missing audit row is a problem someone must see, but it must not hide the
			// response.
			log.error("Could not write audit event for {} {}", request.getMethod(), truncate(path), e);
		}
	}

	/**
	 * Tells the audit log which patient this request was about. Call it from the
	 * controller.
	 */
	public static void markPatient(UUID patientId) {
		if (org.springframework.web.context.request.RequestContextHolder
			.getRequestAttributes() instanceof org.springframework.web.context.request.ServletRequestAttributes a) {
			a.getRequest().setAttribute(PATIENT_ATTRIBUTE, patientId);
		}
	}

	static UUID patientIdIn(String path) {
		Matcher m = PATIENT_PATH.matcher(path);
		return m.matches() ? UUID.fromString(m.group(1)) : null;
	}

	private static String truncate(String path) {
		return path.length() > 500 ? path.substring(0, 500) : path;
	}

}
