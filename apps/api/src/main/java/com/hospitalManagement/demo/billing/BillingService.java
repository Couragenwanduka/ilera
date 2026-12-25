package com.hospitalManagement.demo.billing;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;

/**
 * The bill. Other modules add a charge when something is ordered and void it when that is
 * cancelled. Payments are taken at a desk, or online on Paystack's own page.
 *
 * Nothing here holds care back: no test, medicine, bed, surgery or discharge waits for payment,
 * and emergencies never do.
 */
@Service
public class BillingService {

	private static final Logger log = LoggerFactory.getLogger(BillingService.class);

	private static final SecureRandom RANDOM = new SecureRandom();

	private final ChargeRepository charges;

	private final PaymentRepository payments;

	private final PatientRepository patients;

	private final PaystackClient paystack;

	private final JdbcTemplate jdbc;

	private final Clock clock;

	private final String patientAppUrl;

	public BillingService(ChargeRepository charges, PaymentRepository payments, PatientRepository patients,
			PaystackClient paystack, JdbcTemplate jdbc, Clock clock,
			@Value("${app.patient-url:http://localhost:5180}") String patientAppUrl) {
		this.charges = charges;
		this.payments = payments;
		this.patients = patients;
		this.paystack = paystack;
		this.jdbc = jdbc;
		this.clock = clock;
		this.patientAppUrl = patientAppUrl.replaceAll("/+$", "");
	}

	// ---- Charges (called by other modules, inside their own transaction) ---------------------

	/**
	 * Adds a line to the bill at today's price. Does nothing if this thing is already on the
	 * bill, or if it has no price (logged, so finance can add one).
	 */
	@Transactional
	public void charge(UUID patientId, Charge.Kind kind, String priceCode, String description, int quantity,
			String sourceType, UUID sourceId) {
		Optional<Long> unit = price(kind, priceCode);
		if (unit.isEmpty()) {
			log.warn("No price for {} {}: nothing added to the bill", kind, priceCode);
			return;
		}
		if (!charges.findBySourceTypeAndSourceIdAndStatusNot(sourceType, sourceId, Charge.Status.VOID).isEmpty()) {
			return;
		}
		Charge c = new Charge();
		c.setPatientId(patientId);
		c.setKind(kind);
		c.setDescription(description.length() > 160 ? description.substring(0, 160) : description);
		c.setQuantity(quantity);
		c.setUnitKobo(unit.get());
		c.setAmountKobo(unit.get() * quantity);
		c.setSourceType(sourceType);
		c.setSourceId(sourceId);
		c.setStatus(Charge.Status.OPEN);
		c.setCreatedAt(OffsetDateTime.now(clock));
		charges.save(c);
	}

	/**
	 * What it was for was cancelled. An unpaid line comes off the bill. A paid one stays, and
	 * its payment is flagged so someone refunds it or moves it to another line.
	 */
	@Transactional
	public void voidFor(String sourceType, UUID sourceId) {
		for (Charge c : charges.findBySourceTypeAndSourceIdAndStatusNot(sourceType, sourceId, Charge.Status.VOID)) {
			if (c.getStatus() == Charge.Status.OPEN) {
				c.setStatus(Charge.Status.VOID);
				c.setVoidedAt(OffsetDateTime.now(clock));
			}
			else {
				payments.findById(c.getPaymentId()).ifPresent(p -> p.setNeedsReview(true));
			}
		}
	}

	public Optional<Long> price(Charge.Kind kind, String code) {
		return jdbc.queryForList("SELECT amount_kobo FROM price WHERE kind = ? AND code = ?", Long.class, kind.name(),
				code)
			.stream()
			.findFirst();
	}

	@Transactional(readOnly = true)
	public BillingViews.Prices prices() {
		Map<String, Long> beds = new LinkedHashMap<>();
		Map<String, Long> lab = new LinkedHashMap<>();
		jdbc.query("SELECT kind, code, amount_kobo FROM price WHERE kind IN ('BED_NIGHT', 'LAB') ORDER BY code", rs -> {
			(rs.getString(1).equals("LAB") ? lab : beds).put(rs.getString(2), rs.getLong(3));
		});
		return new BillingViews.Prices(beds, price(Charge.Kind.THEATRE_HOUR, "STANDARD").orElse(0L),
				price(Charge.Kind.VISIT, "CLINIC").orElse(0L), lab);
	}

	// ---- The bill -----------------------------------------------------------------------------

	@Transactional(readOnly = true)
	public BillingViews.Bill bill(UUID patientId) {
		Patient p = patient(patientId);
		List<BillingViews.Line> due = charges.findByPatientIdAndStatusOrderByCreatedAt(patientId, Charge.Status.OPEN)
			.stream()
			.map(BillingService::line)
			.toList();
		List<BillingViews.Paid> paid = payments.findByPatientIdAndStatusOrderByPaidAtDesc(patientId,
				Payment.Status.SUCCESS)
			.stream()
			.map(pay -> new BillingViews.Paid(pay.getReceipt(), pay.getReference(), pay.getAmountKobo(),
					pay.getMethod(), pay.getChannel(), pay.getPaidAt(),
					charges.findByPaymentId(pay.getId()).stream().map(Charge::getDescription).toList()))
			.toList();
		long total = due.stream().mapToLong(BillingViews.Line::amountKobo).sum();
		return new BillingViews.Bill(p.getId(), name(p), p.getHospitalNumber(), total, due, paid, paystack.enabled());
	}

	// ---- Paying at a desk ---------------------------------------------------------------------

	@Transactional
	public BillingViews.Receipt payAtDesk(UUID patientId, BillingViews.DeskPayment in, UUID by) {
		if (in.method() == Payment.Method.PAYSTACK) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose cash, card or transfer at the desk.");
		}
		List<Charge> picked = openCharges(patientId, in.chargeIds());
		Payment pay = newPayment(patientId, picked, in.method());
		pay.setTakenBy(by);
		payments.saveAndFlush(pay);
		link(pay, picked);
		settle(pay, picked, null);
		return receipt(pay);
	}

	// ---- Paying online ------------------------------------------------------------------------

	/** Starts a Paystack payment and returns the page the patient pays on. */
	@Transactional
	public BillingViews.Started startOnline(UUID patientId, List<UUID> chargeIds, String email) {
		if (!paystack.enabled()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Online payment is not set up yet. Please pay at the hospital desk.");
		}
		List<Charge> picked = openCharges(patientId, chargeIds);
		Payment pay = newPayment(patientId, picked, Payment.Method.PAYSTACK);
		payments.saveAndFlush(pay);
		link(pay, picked);
		String url;
		try {
			url = paystack.initialize(email, pay.getAmountKobo(), pay.getReference(), patientAppUrl + "/bill/pay");
		}
		catch (PaystackHttpClient.PaystackException e) {
			pay.setStatus(Payment.Status.FAILED);
			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, e.getMessage() + " Nothing was charged.");
		}
		return new BillingViews.Started(pay.getReference(), url, pay.getAmountKobo());
	}

	/**
	 * Asks Paystack how a payment went, and settles it if it succeeded. Safe to call many times,
	 * from the webhook and from the app at once: the payment row is locked while it is settled.
	 */
	@Transactional
	public BillingViews.PaymentState confirm(String reference) {
		Payment pay = payments.findWithLockByReference(reference)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that payment."));
		if (pay.getStatus() == Payment.Status.PENDING && pay.getMethod() == Payment.Method.PAYSTACK) {
			PaystackClient.Verification v;
			try {
				v = paystack.verify(reference);
			}
			catch (PaystackHttpClient.PaystackException e) {
				// Still unsure: leave it waiting and let the app or the webhook ask again.
				return state(pay);
			}
			if (v.success()) {
				if (v.amountKobo() == pay.getAmountKobo() && "NGN".equalsIgnoreCase(v.currency())) {
					settle(pay, chargesOf(pay), v.channel());
				}
				else {
					// Money came in, but not the amount asked for. A person must look at it.
					log.warn("Paystack amount mismatch on {}: asked {} got {} {}", reference, pay.getAmountKobo(),
							v.amountKobo(), v.currency());
					pay.setStatus(Payment.Status.FAILED);
					pay.setNeedsReview(true);
				}
			}
			else if (v.finished()) {
				pay.setStatus(Payment.Status.FAILED);
			}
		}
		return state(pay);
	}

	@Transactional(readOnly = true)
	public UUID patientOfPayment(String reference) {
		return payments.findByReference(reference)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that payment."))
			.getPatientId();
	}

	// ---- Receipts and the money page ----------------------------------------------------------

	@Transactional(readOnly = true)
	public BillingViews.Receipt receipt(String number) {
		return receipt(payments.findByReceipt(number)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that receipt.")));
	}

	@Transactional(readOnly = true)
	public UUID patientOfReceipt(String number) {
		return payments.findByReceipt(number)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that receipt."))
			.getPatientId();
	}

	@Transactional(readOnly = true)
	public BillingViews.Money money(String period) {
		ZonedDateTime now = ZonedDateTime.now(clock).withZoneSameInstant(ClockConfig.LAGOS);
		boolean month = "month".equals(period);
		ZonedDateTime from = month ? now.toLocalDate().withDayOfMonth(1).atStartOfDay(ClockConfig.LAGOS)
				: now.toLocalDate().atStartOfDay(ClockConfig.LAGOS);
		List<Payment> paid = payments.findByStatusAndPaidAtGreaterThanEqual(Payment.Status.SUCCESS,
				from.toOffsetDateTime());
		Map<Charge.Kind, Long> byKind = new EnumMap<>(Charge.Kind.class);
		Map<Payment.Method, Long> byMethod = new EnumMap<>(Payment.Method.class);
		long taken = 0;
		for (Payment p : paid) {
			taken += p.getAmountKobo();
			byMethod.merge(p.getMethod(), p.getAmountKobo(), Long::sum);
			charges.findByPaymentId(p.getId()).forEach(c -> byKind.merge(c.getKind(), c.getAmountKobo(), Long::sum));
		}
		Map<Charge.Kind, Long> owedByKind = new EnumMap<>(Charge.Kind.class);
		long owed = 0;
		for (Charge c : charges.findByStatus(Charge.Status.OPEN)) {
			owed += c.getAmountKobo();
			owedByKind.merge(c.getKind(), c.getAmountKobo(), Long::sum);
		}
		return new BillingViews.Money(month ? "month" : "today", taken, owed, byKind, byMethod, owedByKind, paid.size(),
				payments.countByNeedsReviewTrue());
	}

	// ---- Helpers ------------------------------------------------------------------------------

	private List<Charge> openCharges(UUID patientId, List<UUID> ids) {
		Set<UUID> wanted = new HashSet<>(ids);
		List<Charge> found = charges.findByIdIn(wanted);
		if (found.size() != wanted.size() || found.stream().anyMatch(c -> !c.getPatientId().equals(patientId))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Some of these are not on this bill.");
		}
		if (found.stream().anyMatch(c -> c.getStatus() != Charge.Status.OPEN)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Some of these were paid or taken off the bill a moment ago. Nothing was charged. Open the bill again.");
		}
		found.sort(Comparator.comparing(Charge::getCreatedAt));
		return found;
	}

	private Payment newPayment(UUID patientId, List<Charge> picked, Payment.Method method) {
		Payment pay = new Payment();
		pay.setPatientId(patientId);
		pay.setReference(reference());
		pay.setAmountKobo(picked.stream().mapToLong(Charge::getAmountKobo).sum());
		pay.setMethod(method);
		pay.setStatus(Payment.Status.PENDING);
		pay.setCreatedAt(OffsetDateTime.now(clock));
		return pay;
	}

	private void link(Payment pay, List<Charge> picked) {
		for (Charge c : picked) {
			jdbc.update("INSERT INTO payment_charge (payment_id, charge_id) VALUES (?, ?)", pay.getId(), c.getId());
		}
	}

	private List<Charge> chargesOf(Payment pay) {
		List<UUID> ids = jdbc.queryForList("SELECT charge_id FROM payment_charge WHERE payment_id = ?", UUID.class,
				pay.getId());
		return charges.findByIdIn(ids);
	}

	/** Marks the payment paid and its lines paid. A line someone else paid meanwhile is flagged, never paid twice. */
	private void settle(Payment pay, List<Charge> picked, String channel) {
		for (Charge c : picked) {
			if (c.getStatus() == Charge.Status.OPEN) {
				c.setStatus(Charge.Status.PAID);
				c.setPaymentId(pay.getId());
			}
			else {
				pay.setNeedsReview(true);
			}
		}
		pay.setStatus(Payment.Status.SUCCESS);
		pay.setChannel(channel);
		pay.setPaidAt(OffsetDateTime.now(clock));
		Long n = jdbc.queryForObject("SELECT nextval('receipt_number_seq')", Long.class);
		pay.setReceipt(String.format("RC-%05d", n));
		payments.flush();
		charges.flush();
	}

	private BillingViews.Receipt receipt(Payment pay) {
		Patient p = patient(pay.getPatientId());
		List<BillingViews.Line> lines = charges.findByPaymentId(pay.getId()).stream().map(BillingService::line).toList();
		return new BillingViews.Receipt(pay.getReceipt(), pay.getReference(), name(p), p.getHospitalNumber(),
				pay.getAmountKobo(), pay.getMethod(), pay.getChannel(), pay.getPaidAt(), lines);
	}

	private static BillingViews.PaymentState state(Payment pay) {
		return new BillingViews.PaymentState(pay.getReference(), pay.getStatus(), pay.getReceipt(), pay.getAmountKobo());
	}

	private static BillingViews.Line line(Charge c) {
		return new BillingViews.Line(c.getId(), c.getKind(), c.getDescription(), c.getQuantity(), c.getUnitKobo(),
				c.getAmountKobo(), c.getCreatedAt());
	}

	private Patient patient(UUID id) {
		return patients.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
	}

	private static String name(Patient p) {
		return (p.getFirstName() + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
	}

	private static String reference() {
		StringBuilder b = new StringBuilder("ILR-");
		String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
		for (int i = 0; i < 12; i++) {
			b.append(chars.charAt(RANDOM.nextInt(chars.length())));
		}
		return b.toString();
	}

}
