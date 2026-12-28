package com.hospitalManagement.demo.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;

/**
 * The admin's shares split each new line; the claims list adds up what the scheme owes.
 */
@SpringBootTest
@ActiveProfiles("test")
class HmoCoverTest {

	@Autowired
	HmoService hmos;

	@Autowired
	BillingService billing;

	@Autowired
	PatientService patients;

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void linesSplitByTheSharesTheAdminSet() {
		String run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		HmoService.Hmo hmo = hmos.save(null,
				new HmoService.SaveHmo("Test HMO " + run, true, Map.of(Charge.Kind.VISIT, 80, Charge.Kind.LAB, 100)));
		UUID patient = patient(run).getId();
		UUID desk = UUID.randomUUID();

		// Before the scheme is on file, the patient pays it all.
		billing.charge(patient, Charge.Kind.VISIT, "CLINIC", "Clinic visit before", 1, "TEST", UUID.randomUUID());
		hmos.setScheme(patient, new HmoService.SetScheme(hmo.id(), "ENR-" + run), desk);

		UUID visit = UUID.randomUUID();
		UUID lab = UUID.randomUUID();
		billing.charge(patient, Charge.Kind.VISIT, "CLINIC", "Clinic visit", 1, "TEST", visit);
		billing.charge(patient, Charge.Kind.LAB, "FBC", "Full blood count", 1, "TEST", lab);
		billing.chargeAmount(patient, Charge.Kind.MEDICINE, "Medicine", 12_345, "TEST", UUID.randomUUID());

		BillingViews.Bill bill = billing.bill(patient);
		assertThat(bill.scheme().name()).isEqualTo("Test HMO " + run);
		assertThat(bill.scheme().enroleeNumber()).isEqualTo("ENR-" + run);
		// ₦10,000 before the scheme + ₦2,000 (20% of the visit) + ₦123.45 medicine.
		assertThat(bill.dueKobo()).isEqualTo(1_000_000 + 200_000 + 12_345);
		assertThat(bill.covered()).singleElement().satisfies(l -> {
			assertThat(l.description()).isEqualTo("Full blood count");
			assertThat(l.hmoKobo()).isEqualTo(500_000);
			assertThat(l.amountKobo()).isZero();
		});

		HmoService.Claims claims = hmos.claims(hmo.id(), YearMonth.now(ZoneId.of("Africa/Lagos")));
		assertThat(claims.totalKobo()).isEqualTo(800_000 + 500_000);
		assertThat(claims.lines()).extracting(HmoService.ClaimLine::enroleeNumber).containsOnly("ENR-" + run);
		String csv = hmos.claimsCsv(claims);
		assertThat(csv).contains("\"ENR-" + run + "\"").contains("8000.00").contains("13000.00");

		// A discount only touches the patient's part; a fully discounted line stays a
		// claim.
		UUID visitLine = jdbc.queryForObject("SELECT id FROM charge WHERE source_id = ?", UUID.class, visit);
		assertThatThrownBy(() -> billing.discount(visitLine, new BillingViews.Discount(200_001, "Too much"), desk))
			.isInstanceOf(ResponseStatusException.class);
		billing.discount(visitLine, new BillingViews.Discount(200_000, "Staff family"), desk);
		assertThat(jdbc.queryForObject("SELECT status FROM charge WHERE id = ?", String.class, visitLine))
			.isEqualTo("COVERED");

		// Cancelled: off the bill and off the claim.
		billing.voidFor("TEST", lab);
		assertThat(hmos.claims(hmo.id(), YearMonth.now(ZoneId.of("Africa/Lagos"))).totalKobo()).isEqualTo(800_000);

		// A scheme switched off splits nothing new.
		hmos.save(hmo.id(), new HmoService.SaveHmo(hmo.name(), false, hmo.cover()));
		billing.chargeAmount(patient, Charge.Kind.LAB, "Another test", 10_000, "TEST", UUID.randomUUID());
		assertThat(billing.bill(patient).due()).anySatisfy(l -> {
			assertThat(l.description()).isEqualTo("Another test");
			assertThat(l.hmoKobo()).isZero();
		});
	}

	private Patient patient(String run) {
		PatientDTO p = new PatientDTO();
		p.setFirstName("Hmo");
		p.setLastName("Cover" + run);
		p.setEmail("hmo-" + run.toLowerCase() + "@test.ilera.ng");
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
