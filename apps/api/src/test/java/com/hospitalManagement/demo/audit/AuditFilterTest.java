package com.hospitalManagement.demo.audit;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;

class AuditFilterTest {

	private static final UUID ID = UUID.fromString("3f1c2a9e-8b7d-4c6e-9a5f-1e2d3c4b5a69");

	@Test
	void findsThePatientInPatientPaths() {
		assertThat(AuditFilter.patientIdIn("/api/patients/" + ID)).isEqualTo(ID);
		assertThat(AuditFilter.patientIdIn("/api/patients/" + ID + "/consents")).isEqualTo(ID);
		assertThat(AuditFilter.patientIdIn("/api/appointments/patient/" + ID)).isEqualTo(ID);
	}

	@Test
	void ignoresPathsThatDoNotNameAPatient() {
		assertThat(AuditFilter.patientIdIn("/api/patients")).isNull();
		assertThat(AuditFilter.patientIdIn("/api/appointments/" + ID)).isNull();
		assertThat(AuditFilter.patientIdIn("/api/doctor/" + ID)).isNull();
	}

	@Test
	void namesActionsInPlainWords() {
		assertThat(AuditService.actionFor("GET", "/api/patients/x")).isEqualTo("VIEW");
		assertThat(AuditService.actionFor("PATCH", "/api/appointments/x/cancel")).isEqualTo("UPDATE");
		assertThat(AuditService.actionFor("POST", "/api/auth/login")).isEqualTo("SIGN_IN");
		assertThat(AuditService.actionFor("POST", "/api/auth/staff-login")).isEqualTo("SIGN_IN");
	}

}
