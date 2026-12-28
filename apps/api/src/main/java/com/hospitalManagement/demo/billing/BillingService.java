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
 * Nothing here holds care back: no test, medicine, bed, surgery or discharge waits for
 * payment, and emergencies never do.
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

	private final com.hospitalManagement.demo.staff.StaffNames staffNames;

	public BillingService(ChargeRepository charges, PaymentRepository payments, PatientRepository patients,
			PaystackClient paystack, JdbcTemplate jdbc, Clock clock,
			@Value("${app.patient-url:http://localhost:5180}") String patientAppUrl,
			com.hospitalManagement.demo.staff.StaffNames staffNames) {
		this.staffNames = staffNames;
		this.charges = charges;
		this.payments = payments;
		this.patients = patients;
		this.paystack = paystack;
		this.jdbc = jdbc;
		this.clock = clock;
		this.patientAppUrl = patientAppUrl.replaceAll("/+$", "");
	}

	// ---- Charges (called by other modules, inside their own transaction)
	// ---------------------

	/**
	 * Adds a line to the bill at today's price. Does nothing if this thing is already on
	 * the bill, or if it has no price (logged, so finance can add one).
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
		cover(c);
		charges.save(c);
	}

	/**
	 * Adds a line whose amount was worked out elsewhere (an ambulance trip). Does nothing
	 * if this thing is already on the bill.
	 */
	@Transactional
	public void chargeAmount(UUID patientId, Charge.Kind kind, String description, long amountKobo, String sourceType,
			UUID sourceId) {
		if (!charges.findBySourceTypeAndSourceIdAndStatusNot(sourceType, sourceId, Charge.Status.VOID).isEmpty()) {
			return;
		}
		Charge c = new Charge();
		c.setPatientId(patientId);
		c.setKind(kind);
		c.setDescription(description.length() > 160 ? description.substring(0, 160) : description);
		c.setQuantity(1);
		c.setUnitKobo(amountKobo);
		c.setAmountKobo(amountKobo);
		c.setSourceType(sourceType);
		c.setSourceId(sourceId);
		c.setStatus(Charge.Status.OPEN);
		c.setCreatedAt(OffsetDateTime.now(clock));
		cover(c);
		charges.save(c);
	}

	/**
	 * What it was for was cancelled. An unpaid line comes off the bill. A paid one stays,
	 * and its payment is flagged so someone refunds it or moves it to another line.
	 */
	@Transactional
	public void voidFor(String sourceType, UUID sourceId) {
		for (Charge c : charges.findBySourceTypeAndSourceIdAndStatusNot(sourceType, sourceId, Charge.Status.VOID)) {
			if (c.getStatus() == Charge.Status.OPEN || c.getStatus() == Charge.Status.COVERED) {
				c.setStatus(Charge.Status.VOID);
				c.setVoidedAt(OffsetDateTime.now(clock));
			}
			else {
				payments.findById(c.getPaymentId()).ifPresent(p -> p.setNeedsReview(true));
			}
		}
	}

	public Optional<Long> price(Charge.Kind kind, String code) {
		return jdbc
			.queryForList("SELECT amount_kobo FROM price WHERE kind = ? AND code = ?", Long.class, kind.name(), code)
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

	// ---- The bill
	// -----------------------------------------------------------------------------

	@Transactional(readOnly = true)
	public BillingViews.Bill bill(UUID patientId) {
		Patient p = patient(patientId);
		List<BillingViews.Line> due = charges.findByPatientIdAndStatusOrderByCreatedAt(patientId, Charge.Status.OPEN)
			.stream()
			.map(BillingService::line)
			.toList();
		List<BillingViews.Paid> paid = payments
			.findByPatientIdAndStatusOrderByPaidAtDesc(patientId, Payment.Status.SUCCESS)
			.stream()
			.map(pay -> new BillingViews.Paid(pay.getReceipt(), pay.getReference(), pay.getAmountKobo(),
					pay.getMethod(), pay.getChannel(), pay.getPaidAt(),
					charges.findByPaymentId(pay.getId()).stream().map(Charge::getDescription).toList()))
			.toList();
		long total = due.stream().mapToLong(BillingViews.Line::amountKobo).sum();
		List<BillingViews.Deposit> deposits = jdbc.query(
				"""
						SELECT reference, amount_kobo, left_kobo, method, taken_at FROM deposit WHERE patient_id = ? ORDER BY taken_at DESC
						""",
				(rs, i) -> new BillingViews.Deposit(rs.getString(1), rs.getLong(2), rs.getLong(3),
						Payment.Method.valueOf(rs.getString(4)), rs.getObject(5, OffsetDateTime.class)),
				patientId);
		List<BillingViews.Refund> refunds = jdbc.query(
				"""
						SELECT r.reference, r.amount_kobo, r.method, r.reason, r.given_by, r.given_at, coalesce(p.receipt, d.reference)
						FROM refund r LEFT JOIN payment p ON p.id = r.payment_id LEFT JOIN deposit d ON d.id = r.deposit_id
						WHERE r.patient_id = ? ORDER BY r.given_at DESC
						""",
				(rs, i) -> new BillingViews.Refund(rs.getString(1), rs.getLong(2), rs.getString(3), rs.getString(4),
						staffNames.of(rs.getObject(5, UUID.class)), rs.getObject(6, OffsetDateTime.class),
						rs.getString(7)),
				patientId);
		long left = deposits.stream().mapToLong(BillingViews.Deposit::leftKobo).sum();
		List<BillingViews.Line> covered = charges
			.findByPatientIdAndStatusOrderByCreatedAt(patientId, Charge.Status.COVERED)
			.stream()
			.map(BillingService::line)
			.toList();
		return new BillingViews.Bill(p.getId(), name(p), p.getHospitalNumber(), total, due, paid, paystack.enabled(),
				left, deposits, refunds, paystack.enabled() && paystack.live(), scheme(patientId), covered);
	}

	/** The patient's scheme now, or null. */
	public BillingViews.Scheme scheme(UUID patientId) {
		return jdbc.query(
				"SELECT h.id, h.name, m.enrolee_number FROM patient_hmo m JOIN hmo h ON h.id = m.hmo_id WHERE m.patient_id = ?",
				(rs, i) -> new BillingViews.Scheme(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)),
				patientId)
			.stream()
			.findFirst()
			.orElse(null);
	}

	/**
	 * Splits a new line between the patient and their scheme, by the share the admin set
	 * for this kind of service. No scheme, an inactive one, or no share set: the patient
	 * pays it all.
	 */
	private void cover(Charge c) {
		long full = c.getUnitKobo() * c.getQuantity();
		jdbc.query("""
				SELECT m.hmo_id, m.enrolee_number, v.share_percent FROM patient_hmo m
				JOIN hmo h ON h.id = m.hmo_id AND h.active
				JOIN hmo_cover v ON v.hmo_id = m.hmo_id AND v.kind = ?
				WHERE m.patient_id = ? AND v.share_percent > 0
				""", rs -> {
			long hmo = java.math.BigDecimal.valueOf(full)
				.multiply(java.math.BigDecimal.valueOf(rs.getInt(3)))
				.divide(java.math.BigDecimal.valueOf(100), 0, java.math.RoundingMode.HALF_UP)
				.longValue();
			c.setHmoId(rs.getObject(1, UUID.class));
			c.setHmoEnrolee(rs.getString(2));
			c.setHmoKobo(hmo);
			c.setAmountKobo(full - hmo);
			if (c.getAmountKobo() == 0) {
				c.setStatus(Charge.Status.COVERED);
			}
		}, c.getKind().name(), c.getPatientId());
	}

	// ---- Paying at a desk
	// ---------------------------------------------------------------------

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

	// ---- Deposits
	// ----------------------------------------------------------------------------

	/**
	 * Money taken ahead, such as on admission. It pays lines later, when the desk
	 * chooses.
	 */
	@Transactional
	public BillingViews.Bill takeDeposit(UUID patientId, BillingViews.NewDeposit in, UUID by) {
		patient(patientId);
		if (in.method() == Payment.Method.PAYSTACK || in.method() == Payment.Method.DEPOSIT) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose cash, card or transfer at the desk.");
		}
		jdbc.update(
				"""
						INSERT INTO deposit (id, patient_id, amount_kobo, left_kobo, method, taken_by, taken_at) VALUES (?, ?, ?, ?, ?, ?, ?)
						""",
				UUID.randomUUID(), patientId, in.amountKobo(), in.amountKobo(), in.method().name(), by,
				OffsetDateTime.now(clock));
		return bill(patientId);
	}

	/**
	 * Pays the picked lines from what is left on deposits, oldest deposit first. All or
	 * nothing.
	 */
	@Transactional
	public BillingViews.Receipt payFromDeposit(UUID patientId, List<UUID> chargeIds, UUID by) {
		List<Charge> picked = openCharges(patientId, chargeIds);
		long total = picked.stream().mapToLong(Charge::getAmountKobo).sum();
		List<Object[]> deposits = jdbc.query(
				"SELECT id, left_kobo FROM deposit WHERE patient_id = ? AND left_kobo > 0 ORDER BY taken_at FOR UPDATE",
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getLong(2) }, patientId);
		long left = deposits.stream().mapToLong(d -> (long) d[1]).sum();
		if (total == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick something to pay.");
		}
		if (left < total) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The deposit has " + naira(left)
					+ " left, and these come to " + naira(total) + ". Nothing was taken.");
		}
		Payment pay = newPayment(patientId, picked, Payment.Method.DEPOSIT);
		pay.setTakenBy(by);
		payments.saveAndFlush(pay);
		link(pay, picked);
		long owed = total;
		for (Object[] d : deposits) {
			if (owed == 0) {
				break;
			}
			long use = Math.min(owed, (long) d[1]);
			jdbc.update("UPDATE deposit SET left_kobo = left_kobo - ? WHERE id = ?", use, d[0]);
			jdbc.update("INSERT INTO deposit_use (deposit_id, payment_id, amount_kobo) VALUES (?, ?, ?)", d[0],
					pay.getId(), use);
			owed -= use;
		}
		settle(pay, picked, "Deposit");
		return receipt(pay);
	}

	// ---- Discounts
	// ---------------------------------------------------------------------------

	/**
	 * Takes an amount off one unpaid line. Taking it all off removes the line from the
	 * bill.
	 */
	@Transactional
	public BillingViews.Bill discount(UUID chargeId, BillingViews.Discount in, UUID by) {
		Charge c = charges.findById(chargeId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that line."));
		if (c.getStatus() != Charge.Status.OPEN) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Only an unpaid line can be discounted.");
		}
		// What the patient pays before the discount: the scheme's part is not theirs.
		long full = c.getUnitKobo() * c.getQuantity() - c.getHmoKobo();
		if (in.amountKobo() > full) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The discount is more than the line.");
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		c.setDiscountKobo(in.amountKobo());
		c.setDiscountReason(in.reason().trim());
		c.setDiscountedBy(by);
		c.setDiscountedAt(now);
		c.setAmountKobo(full - in.amountKobo());
		if (c.getAmountKobo() == 0 && c.getHmoKobo() > 0) {
			c.setStatus(Charge.Status.COVERED);
		}
		else if (c.getAmountKobo() == 0) {
			c.setStatus(Charge.Status.VOID);
			c.setVoidedAt(now);
		}
		charges.flush();
		return bill(c.getPatientId());
	}

	public UUID patientOfCharge(UUID chargeId) {
		return charges.findById(chargeId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that line."))
			.getPatientId();
	}

	// ---- Refunds and review
	// ------------------------------------------------------------------

	/**
	 * Records money given back, from a payment (by receipt) or a deposit. Never more than
	 * is left to give.
	 */
	@Transactional
	public BillingViews.Bill refund(UUID patientId, BillingViews.NewRefund in, UUID by) {
		String from = in.from().trim().toUpperCase();
		OffsetDateTime now = OffsetDateTime.now(clock);
		if (from.startsWith("DP-")) {
			List<Object[]> d = jdbc.query(
					"SELECT id, left_kobo FROM deposit WHERE reference = ? AND patient_id = ? FOR UPDATE",
					(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getLong(2) }, from, patientId);
			if (d.isEmpty()) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that deposit on this bill.");
			}
			if (in.amountKobo() > (long) d.get(0)[1]) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Only " + naira((long) d.get(0)[1]) + " is left on that deposit.");
			}
			jdbc.update("UPDATE deposit SET left_kobo = left_kobo - ? WHERE id = ?", in.amountKobo(), d.get(0)[0]);
			jdbc.update("""
					INSERT INTO refund (id, patient_id, deposit_id, amount_kobo, method, reason, given_by, given_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)
					""", UUID.randomUUID(), patientId, d.get(0)[0], in.amountKobo(), in.method(), in.reason().trim(),
					by, now);
		}
		else {
			Payment pay = payments.findByReceipt(from)
				.filter(p -> p.getPatientId().equals(patientId))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
						"We could not find that receipt on this bill."));
			if (pay.getMethod() == Payment.Method.DEPOSIT) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"That was paid from a deposit. Refund the deposit it came from instead.");
			}
			long given = jdbc.queryForObject("SELECT coalesce(sum(amount_kobo), 0) FROM refund WHERE payment_id = ?",
					Long.class, pay.getId());
			if (given + in.amountKobo() > pay.getAmountKobo()) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Only " + naira(pay.getAmountKobo() - given) + " of that payment is left to give back.");
			}
			jdbc.update("""
					INSERT INTO refund (id, patient_id, payment_id, amount_kobo, method, reason, given_by, given_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)
					""", UUID.randomUUID(), patientId, pay.getId(), in.amountKobo(), in.method(), in.reason().trim(),
					by, now);
			pay.setNeedsReview(false);
			payments.flush();
		}
		return bill(patientId);
	}

	/**
	 * Payments flagged for someone to look at: a paid line was cancelled, or a line was
	 * paid twice.
	 */
	@Transactional(readOnly = true)
	public List<BillingViews.Review> toReview() {
		return payments.findByNeedsReviewTrueOrderByPaidAt().stream().map(pay -> {
			Patient p = patient(pay.getPatientId());
			long given = jdbc.queryForObject("SELECT coalesce(sum(amount_kobo), 0) FROM refund WHERE payment_id = ?",
					Long.class, pay.getId());
			List<String> items = jdbc.queryForList(
					"""
							SELECT c.description FROM payment_charge pc JOIN charge c ON c.id = pc.charge_id WHERE pc.payment_id = ?
							ORDER BY c.created_at
							""",
					String.class, pay.getId());
			return new BillingViews.Review(pay.getReference(), pay.getReceipt(), p.getId(), name(p),
					p.getHospitalNumber(), pay.getAmountKobo(), given, pay.getPaidAt(), items);
		}).toList();
	}

	/** Nothing to give back after all, for example the line was moved to another one. */
	@Transactional
	public List<BillingViews.Review> reviewed(String reference) {
		Payment pay = payments.findByReference(reference)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that payment."));
		pay.setNeedsReview(false);
		payments.flush();
		return toReview();
	}

	private static String naira(long kobo) {
		return String.format("₦%,d", kobo / 100);
	}

	// ---- Paying online
	// ------------------------------------------------------------------------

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
	 * Asks Paystack how a payment went, and settles it if it succeeded. Safe to call many
	 * times, from the webhook and from the app at once: the payment row is locked while
	 * it is settled.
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
				// Still unsure: leave it waiting and let the app or the webhook ask
				// again.
				return state(pay);
			}
			if (v.success()) {
				if (v.amountKobo() == pay.getAmountKobo() && "NGN".equalsIgnoreCase(v.currency())) {
					settle(pay, chargesOf(pay), v.channel());
				}
				else {
					// Money came in, but not the amount asked for. A person must look at
					// it.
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

	// ---- Receipts and the money page
	// ----------------------------------------------------------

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
			// Paying from a deposit moves money already counted when the deposit was
			// taken.
			if (p.getMethod() != Payment.Method.DEPOSIT) {
				taken += p.getAmountKobo();
				byMethod.merge(p.getMethod(), p.getAmountKobo(), Long::sum);
			}
			charges.findByPaymentId(p.getId()).forEach(c -> byKind.merge(c.getKind(), c.getAmountKobo(), Long::sum));
		}
		long depositsTaken = 0;
		for (Object[] d : jdbc.query("SELECT method, amount_kobo FROM deposit WHERE taken_at >= ?",
				(rs, i) -> new Object[] { rs.getString(1), rs.getLong(2) }, from.toOffsetDateTime())) {
			depositsTaken += (long) d[1];
			byMethod.merge(Payment.Method.valueOf((String) d[0]), (long) d[1], Long::sum);
		}
		taken += depositsTaken;
		long held = jdbc.queryForObject("SELECT coalesce(sum(left_kobo), 0) FROM deposit", Long.class);
		long refunded = jdbc.queryForObject("SELECT coalesce(sum(amount_kobo), 0) FROM refund WHERE given_at >= ?",
				Long.class, from.toOffsetDateTime());
		long discounted = jdbc.queryForObject(
				"SELECT coalesce(sum(discount_kobo), 0) FROM charge WHERE discounted_at >= ?", Long.class,
				from.toOffsetDateTime());
		Map<Charge.Kind, Long> owedByKind = new EnumMap<>(Charge.Kind.class);
		long owed = 0;
		for (Charge c : charges.findByStatus(Charge.Status.OPEN)) {
			owed += c.getAmountKobo();
			owedByKind.merge(c.getKind(), c.getAmountKobo(), Long::sum);
		}
		return new BillingViews.Money(month ? "month" : "today", taken, owed, byKind, byMethod, owedByKind, paid.size(),
				payments.countByNeedsReviewTrue(), depositsTaken, held, refunded, discounted);
	}

	// ---- Helpers
	// ------------------------------------------------------------------------------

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

	/**
	 * Marks the payment paid and its lines paid. A line someone else paid meanwhile is
	 * flagged, never paid twice.
	 */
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
		List<BillingViews.Line> lines = charges.findByPaymentId(pay.getId())
			.stream()
			.map(BillingService::line)
			.toList();
		return new BillingViews.Receipt(pay.getReceipt(), pay.getReference(), name(p), p.getHospitalNumber(),
				pay.getAmountKobo(), pay.getMethod(), pay.getChannel(), pay.getPaidAt(), lines);
	}

	private static BillingViews.PaymentState state(Payment pay) {
		return new BillingViews.PaymentState(pay.getReference(), pay.getStatus(), pay.getReceipt(),
				pay.getAmountKobo());
	}

	private static BillingViews.Line line(Charge c) {
		return new BillingViews.Line(c.getId(), c.getKind(), c.getDescription(), c.getQuantity(), c.getUnitKobo(),
				c.getAmountKobo(), c.getCreatedAt(), c.getDiscountKobo(), c.getDiscountReason(), c.getHmoKobo());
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
