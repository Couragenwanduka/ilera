package com.hospitalManagement.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicReference;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.TestPropertySource;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffService;
import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminService;
import com.hospitalManagement.demo.billing.PaystackClient;
import com.hospitalManagement.demo.billing.PaystackSignature;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Charges from orders, desk payments, Paystack payments and the webhook, against
 * Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "paystack.secret-key=sk_test_only_for_tests")
class BillingIntegrationTest {

	private static final String PASSWORD = "test-pass-1234";

	/** What the fake Paystack says next time it is asked about a payment. */
	static final AtomicReference<PaystackClient.Verification> NEXT = new AtomicReference<>();

	@TestConfiguration
	static class FakePaystackConfig {

		@Bean
		@Primary
		PaystackClient fakePaystack() {
			return new PaystackClient() {
				@Override
				public boolean enabled() {
					return true;
				}

				@Override
				public String initialize(String email, long amountKobo, String reference, String callbackUrl) {
					return "https://checkout.paystack.test/" + reference;
				}

				@Override
				public Verification verify(String reference) {
					return NEXT.get();
				}
			};
		}

	}

	@Autowired
	MockMvc mvc;

	@Autowired
	PatientService patientService;

	@Autowired
	DoctorService doctorService;

	@Autowired
	StaffService staffService;

	@Autowired
	AdminService adminService;

	@Autowired
	PaystackSignature signature;

	@Autowired
	JwtUtil jwt;

	@Autowired
	ObjectMapper json;

	String run;

	Patient ada;

	String patientToken;

	String doctorToken;

	String otherDoctorToken;

	String nurseToken;

	String adminToken;

	@BeforeEach
	void setUp() {
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		doctorToken = doctor("A");
		otherDoctorToken = doctor("B");
		nurseToken = staff(Role.NURSE);
		adminToken = admin();

		PatientDTO p = new PatientDTO();
		p.setFirstName("Ada");
		p.setLastName("Bill" + run);
		p.setEmail("ada-" + run + "@test.ilera.ng");
		p.setPassword(PASSWORD);
		p.setPhoneNumber("08000000000");
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		ada = patientService.createPatient(p);
		patientToken = "Bearer " + jwt.generateToken("ada-" + run + "@test.ilera.ng", Role.PATIENT.authority());
	}

	private String doctor(String tag) {
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Doc");
		d.setLastName(tag + run);
		d.setEmail("doc" + tag + "-" + run + "@test.ilera.ng");
		d.setPhoneNumber("08000000010");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword(PASSWORD);
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("LIC-" + tag + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		doctorService.createDoctor(d);
		return "Bearer " + jwt.generateToken(d.getEmail(), Role.DOCTOR.authority());
	}

	private String staff(Role role) {
		return staff(role, "");
	}

	private String staff(Role role, String tag) {
		String email = role.name().toLowerCase() + tag + "-" + run + "@test.ilera.ng";
		staffService.create(new StaffService.NewStaff(role.name().charAt(0) + tag + "-" + run, "Test", role.name(),
				role, "Unit", email, "08000000011", PASSWORD));
		return "Bearer " + jwt.generateToken(email, role.authority());
	}

	private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expected) throws Exception {
		req.header("Authorization", token);
		if (body != null) {
			req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		String out = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
		return out.isEmpty() ? null : json.readTree(out);
	}

	private String admin() {
		AdminDTO a = new AdminDTO();
		a.setFirstName("Bed");
		a.setLastName("Manager" + run);
		a.setEmail("admin-" + run + "@test.ilera.ng");
		a.setPhoneNumber("08000000020");
		a.setPassword(PASSWORD);
		adminService.createAdmin(a);
		return "Bearer " + jwt.generateToken(a.getEmail(), Role.ADMIN.authority());
	}

	private JsonNode order(String test) throws Exception {
		return call(post("/api/orders"), doctorToken,
				Map.of("patientId", ada.getId(), "tests", List.of(test), "priority", "ROUTINE"), 201)
			.get(0);
	}

	private JsonNode bill() throws Exception {
		return call(get("/api/billing/patients/" + ada.getId()), patientToken, null, 200);
	}

	private String lineFor(String description) throws Exception {
		for (JsonNode l : bill().get("due")) {
			if (l.get("description").asString().equals(description)) {
				return l.get("id").asString();
			}
		}
		throw new AssertionError("Not on the bill: " + description);
	}

	@Test
	void ordersGoOnTheBillAndTheDeskTakesPayment() throws Exception {
		order("LIPID");
		String fbc = order("FBC").get("id").asString();
		JsonNode b = bill();
		assertThat(b.get("due")).hasSize(2);
		assertThat(b.get("dueKobo").asLong()).isEqualTo(800000 + 500000);

		call(post("/api/orders/" + fbc + "/cancel"), doctorToken, null, 200);
		b = bill();
		assertThat(b.get("due")).hasSize(1);
		assertThat(b.get("dueKobo").asLong()).isEqualTo(800000);

		String lipid = lineFor("Cholesterol panel");
		Map<String, Object> cash = Map.of("chargeIds", List.of(lipid), "method", "CASH");
		call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), doctorToken, cash, 403);
		call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), patientToken, cash, 403);
		JsonNode receipt = call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), nurseToken, cash, 200);
		assertThat(receipt.get("receipt").asString()).startsWith("RC-");
		assertThat(receipt.get("amountKobo").asLong()).isEqualTo(800000);
		// The same line cannot be paid twice.
		call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), nurseToken, cash, 409);

		b = bill();
		assertThat(b.get("dueKobo").asLong()).isZero();
		assertThat(b.get("paid")).hasSize(1);
		call(get("/api/billing/receipts/" + receipt.get("receipt").asString()), patientToken, null, 200);
		call(get("/api/billing/patients/" + ada.getId()), otherDoctorToken, null, 403);
	}

	@Test
	void paystackPaysOnlyWhenPaystackSaysTheRightAmountCameIn() throws Exception {
		order("ECG");
		String ecg = lineFor("ECG");
		call(post("/api/billing/patients/" + ada.getId() + "/online-payments"), nurseToken,
				Map.of("chargeIds", List.of(ecg)), 403);
		JsonNode started = call(post("/api/billing/patients/" + ada.getId() + "/online-payments"), patientToken,
				Map.of("chargeIds", List.of(ecg)), 200);
		String ref = started.get("reference").asString();
		assertThat(started.get("payUrl").asString()).endsWith(ref);

		// Paystack has not finished yet: still waiting, nothing paid.
		NEXT.set(new PaystackClient.Verification(false, false, 0, "NGN", null));
		assertThat(
				call(post("/api/billing/payments/" + ref + "/check"), patientToken, null, 200).get("status").asString())
			.isEqualTo("PENDING");

		// The wrong amount came in: a person must look, and the line stays unpaid.
		NEXT.set(new PaystackClient.Verification(true, true, 100, "NGN", "card"));
		assertThat(
				call(post("/api/billing/payments/" + ref + "/check"), patientToken, null, 200).get("status").asString())
			.isEqualTo("FAILED");
		assertThat(bill().get("due")).hasSize(1);

		JsonNode again = call(post("/api/billing/patients/" + ada.getId() + "/online-payments"), patientToken,
				Map.of("chargeIds", List.of(ecg)), 200);
		String ref2 = again.get("reference").asString();
		NEXT.set(new PaystackClient.Verification(true, true, 800000, "NGN", "bank_transfer"));
		JsonNode done = call(post("/api/billing/payments/" + ref2 + "/check"), patientToken, null, 200);
		assertThat(done.get("status").asString()).isEqualTo("SUCCESS");
		assertThat(done.get("receipt").asString()).startsWith("RC-");
		// Asking again changes nothing and never charges twice.
		JsonNode twice = call(post("/api/billing/payments/" + ref2 + "/check"), patientToken, null, 200);
		assertThat(twice.get("receipt").asString()).isEqualTo(done.get("receipt").asString());
		assertThat(bill().get("dueKobo").asLong()).isZero();
	}

	@Test
	void theWebhookNeedsPaystacksSignature() throws Exception {
		order("MAL");
		String mal = lineFor("Malaria test");
		String ref = call(post("/api/billing/patients/" + ada.getId() + "/online-payments"), patientToken,
				Map.of("chargeIds", List.of(mal)), 200)
			.get("reference")
			.asString();
		String event = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"" + ref + "\"}}";
		NEXT.set(new PaystackClient.Verification(true, true, 300000, "NGN", "card"));

		mvc.perform(post("/api/billing/paystack/webhook").contentType(MediaType.APPLICATION_JSON)
			.content(event)
			.header("x-paystack-signature", "not-the-signature")).andExpect(status().isUnauthorized());
		assertThat(bill().get("due")).hasSize(1);

		mvc.perform(post("/api/billing/paystack/webhook").contentType(MediaType.APPLICATION_JSON)
			.content(event)
			.header("x-paystack-signature", signature.sign(event))).andExpect(status().isOk());
		assertThat(bill().get("dueKobo").asLong()).isZero();
	}

	@Test
	void cancellingSomethingPaidFlagsItForARefund() throws Exception {
		long before = call(get("/api/billing/money"), adminToken, null, 200).get("needsReview").asLong();
		String urine = order("URINE").get("id").asString();
		call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), nurseToken,
				Map.of("chargeIds", List.of(lineFor("Urine test")), "method", "TRANSFER_AT_DESK"), 200);
		call(post("/api/orders/" + urine + "/cancel"), doctorToken, null, 200);
		JsonNode money = call(get("/api/billing/money?period=month"), adminToken, null, 200);
		assertThat(money.get("needsReview").asLong()).isEqualTo(before + 1);
		assertThat(money.get("takenKobo").asLong()).isGreaterThanOrEqualTo(250000);
		call(get("/api/billing/money"), nurseToken, null, 403);
	}

	@Test
	void aDepositPaysLinesLaterAndWhatIsLeftCanBeGivenBack() throws Exception {
		String base = "/api/billing/patients/" + ada.getId();
		call(post(base + "/deposits"), doctorToken, Map.of("amountKobo", 1000000, "method", "CASH"), 403);
		JsonNode b = call(post(base + "/deposits"), nurseToken, Map.of("amountKobo", 1000000, "method", "CASH"), 200);
		assertThat(b.get("depositLeftKobo").asLong()).isEqualTo(1000000);
		String dp = b.get("deposits").get(0).get("reference").asString();
		assertThat(dp).startsWith("DP-");

		order("LIPID");
		order("FBC");
		// ₦8,000 + ₦5,000 is more than the ₦10,000 left: nothing is taken.
		List<String> both = List.of(lineFor("Cholesterol panel"), lineFor("Full blood count"));
		assertThat(call(post(base + "/deposit-payments"), nurseToken, Map.of("chargeIds", both), 409).get("error")
			.asString()).contains("Nothing was taken");
		JsonNode r = call(post(base + "/deposit-payments"), nurseToken,
				Map.of("chargeIds", List.of(lineFor("Cholesterol panel"))), 200);
		assertThat(r.get("method").asString()).isEqualTo("DEPOSIT");
		assertThat(bill().get("depositLeftKobo").asLong()).isEqualTo(200000);

		// The money page counts the deposit once, when it was taken.
		JsonNode money = call(get("/api/billing/money?period=month"), adminToken, null, 200);
		assertThat(money.get("depositsTakenKobo").asLong()).isGreaterThanOrEqualTo(1000000);
		assertThat(money.get("takenByMethod").has("DEPOSIT")).isFalse();

		// What is left goes back, never more.
		Map<String, Object> tooMuch = Map.of("from", dp, "amountKobo", 300000, "method", "CASH", "reason",
				"Going home");
		call(post(base + "/refunds"), nurseToken, tooMuch, 403);
		call(post(base + "/refunds"), adminToken, tooMuch, 409);
		b = call(post(base + "/refunds"), adminToken,
				Map.of("from", dp, "amountKobo", 200000, "method", "CASH", "reason", "Going home"), 200);
		assertThat(b.get("depositLeftKobo").asLong()).isZero();
		assertThat(b.get("refunds").get(0).get("reference").asString()).startsWith("RF-");
		// A payment made from a deposit is refunded through the deposit.
		call(post(base + "/refunds"), adminToken,
				Map.of("from", r.get("receipt").asString(), "amountKobo", 100, "method", "CASH", "reason", "x"), 409);
	}

	@Test
	void theAdminDiscountsALineWithAReason() throws Exception {
		order("FBC");
		String line = lineFor("Full blood count");
		call(post("/api/billing/charges/" + line + "/discount"), nurseToken,
				Map.of("amountKobo", 100000, "reason", "Staff family"), 403);
		call(post("/api/billing/charges/" + line + "/discount"), adminToken,
				Map.of("amountKobo", 600000, "reason", "Too much"), 400);
		JsonNode b = call(post("/api/billing/charges/" + line + "/discount"), adminToken,
				Map.of("amountKobo", 100000, "reason", "Staff family"), 200);
		assertThat(b.get("due").get(0).get("amountKobo").asLong()).isEqualTo(400000);
		assertThat(b.get("due").get(0).get("discountReason").asString()).isEqualTo("Staff family");
		// Waiving it all takes it off the bill.
		b = call(post("/api/billing/charges/" + line + "/discount"), adminToken,
				Map.of("amountKobo", 500000, "reason", "Waived"), 200);
		assertThat(b.get("due")).isEmpty();
	}

	@Test
	void aFlaggedPaymentIsRefundedOrMarkedLookedAt() throws Exception {
		String urine = order("URINE").get("id").asString();
		JsonNode paid = call(post("/api/billing/patients/" + ada.getId() + "/desk-payments"), nurseToken,
				Map.of("chargeIds", List.of(lineFor("Urine test")), "method", "TRANSFER_AT_DESK"), 200);
		call(post("/api/orders/" + urine + "/cancel"), doctorToken, null, 200);
		JsonNode review = call(get("/api/billing/review"), adminToken, null, 200);
		assertThat(review.findValuesAsString("receipt")).contains(paid.get("receipt").asString());
		call(post("/api/billing/patients/" + ada.getId() + "/refunds"), adminToken,
				Map.of("from", paid.get("receipt").asString(), "amountKobo", 250000, "method", "TRANSFER_AT_DESK",
						"reason", "Test cancelled"),
				200);
		assertThat(call(get("/api/billing/review"), adminToken, null, 200).findValuesAsString("receipt"))
			.doesNotContain(paid.get("receipt").asString());
		call(post("/api/billing/patients/" + ada.getId() + "/refunds"), adminToken,
				Map.of("from", paid.get("receipt").asString(), "amountKobo", 1, "method", "CASH", "reason", "Again"),
				409);
		call(get("/api/billing/review"), nurseToken, null, 403);
	}

}
