package com.hospitalManagement.demo.ambulance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.hospitalManagement.demo.maps.GoogleMaps;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;

/**
 * Base plus per km of road, billed once after the handover, and only once everything is
 * known.
 */
@SpringBootTest
@ActiveProfiles("test")
class AmbulanceFeesTest {

	@MockitoBean
	GoogleMaps maps;

	@Autowired
	AmbulanceFees fees;

	@Autowired
	PatientService patients;

	@Autowired
	JdbcTemplate jdbc;

	String run;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		when(maps.routesOn()).thenReturn(true);
		when(maps.hospital()).thenReturn(new GoogleMaps.Place(6.45, 3.39, null));
		when(maps.route(any(), any())).thenReturn(new GoogleMaps.Route(12_345, 1_500));
	}

	@Test
	void aFinishedTripIsBilledBasePlusRoadKilometresOnce() {
		UUID patient = patient("Fee").getId();
		UUID job = closedJob(patient);
		jdbc.update("DELETE FROM ambulance_price");
		assertThat(fees.workOut(job)).isEqualTo("NO_PRICE");
		assertThat(charges(job)).isZero();

		// ₦10,000 + 12.3 km × ₦500 = ₦16,150
		fees.setPrice(new AmbulanceFees.NewPrice(1_000_000, 50_000), UUID.randomUUID());
		assertThat(fees.workOut(job)).isEqualTo("CHARGED");
		assertThat(jdbc.queryForObject(
				"SELECT amount_kobo FROM charge WHERE source_type = 'AMBULANCE_JOB' AND source_id = ?", Long.class,
				job))
			.isEqualTo(1_615_000L);
		assertThat(jdbc.queryForObject("SELECT description FROM charge WHERE source_id = ?", String.class, job))
			.contains("12.3 km");
		assertThat(fees.fee(job).state()).isEqualTo("CHARGED");

		// Running again never bills it twice.
		fees.run();
		assertThat(charges(job)).isEqualTo(1);
	}

	@Test
	void anUnknownPatientWaitsUntilTheirRecordIsLinked() {
		fees.setPrice(new AmbulanceFees.NewPrice(1_000_000, 50_000), UUID.randomUUID());
		UUID job = closedJob(null);
		assertThat(fees.workOut(job)).isEqualTo("NO_PATIENT");
		assertThat(fees.fee(job).kobo()).isEqualTo(1_615_000L);
		jdbc.update("UPDATE ambulance_job SET patient_id = ? WHERE id = ?", patient("Later").getId(), job);
		assertThat(fees.workOut(job)).isEqualTo("CHARGED");
	}

	@Test
	void noRoadDistanceMeansNoFeeYet() {
		fees.setPrice(new AmbulanceFees.NewPrice(1_000_000, 50_000), UUID.randomUUID());
		when(maps.routesOn()).thenReturn(false);
		UUID job = closedJob(patient("NoMap").getId());
		assertThat(fees.workOut(job)).isEqualTo("NO_DISTANCE");
		assertThat(charges(job)).isZero();
	}

	private int charges(UUID job) {
		return jdbc.queryForObject("SELECT count(*) FROM charge WHERE source_type = 'AMBULANCE_JOB' AND source_id = ?",
				Integer.class, job);
	}

	/**
	 * A finished trip as the fee job sees it. A real closed job also needs a van and a
	 * handover; the fee only reads fee_state, so the row is stored as cancelled to skip
	 * those.
	 */
	private UUID closedJob(UUID patient) {
		OffsetDateTime now = OffsetDateTime.now();
		return jdbc.queryForObject(
				"""
						INSERT INTO ambulance_job (source, priority, status, complaint, patient_id, patient_description, location_text,
						                           latitude, longitude, created_at, closed_at, close_reason, fee_state)
						VALUES ('CALL', 'AMBER', 'CANCELLED', 'Fall', ?, ?, 'Test street', 6.5, 3.35, ?, ?, 'Fee test', 'PENDING') RETURNING id
						""",
				UUID.class, patient, patient == null ? "Woman, about 40" : null, now, now);
	}

	private Patient patient(String first) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(first);
		p.setLastName("Fee" + run);
		p.setEmail(first.toLowerCase() + "-f" + run + "@test.ilera.ng");
		p.setPassword("test-pass-1234");
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		return patients.createPatient(p);
	}

}
