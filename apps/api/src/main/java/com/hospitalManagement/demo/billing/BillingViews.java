package com.hospitalManagement.demo.billing;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

/**
 * What the billing endpoints send and take. Money is in kobo; the apps format it as
 * naira.
 */
public final class BillingViews {

	private BillingViews() {
	}

	public record Line(UUID id, Charge.Kind kind, String description, int quantity, long unitKobo, long amountKobo,
			OffsetDateTime createdAt, long discountKobo, String discountReason, long hmoKobo) {
	}

	/** The patient's HMO or NHIA scheme, as the desk recorded it. */
	public record Scheme(UUID hmoId, String name, String enroleeNumber) {
	}

	public record Deposit(String reference, long amountKobo, long leftKobo, Payment.Method method,
			OffsetDateTime takenAt) {
	}

	public record Refund(String reference, long amountKobo, String method, String reason, String givenBy,
			OffsetDateTime givenAt, String from) {
	}

	public record NewDeposit(
			@jakarta.validation.constraints.Min(100) @jakarta.validation.constraints.Max(100_000_000_00L) long amountKobo,
			@NotNull Payment.Method method) {
	}

	public record Discount(@jakarta.validation.constraints.Min(1) long amountKobo,
			@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 160) String reason) {
	}

	/** From a payment's receipt (RC-…) or a deposit (DP-…). */
	public record NewRefund(@jakarta.validation.constraints.NotBlank String from,
			@jakarta.validation.constraints.Min(1) long amountKobo,
			@NotNull @jakarta.validation.constraints.Pattern(regexp = "CASH|TRANSFER_AT_DESK") String method,
			@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 300) String reason) {
	}

	/** A payment that took money for lines later cancelled, or for lines paid twice. */
	public record Review(String reference, String receipt, UUID patientId, String patientName, String hospitalNumber,
			long amountKobo, long refundedKobo, OffsetDateTime paidAt, List<String> items) {
	}

	public record Paid(String receipt, String reference, long amountKobo, Payment.Method method, String channel,
			OffsetDateTime paidAt, List<String> items) {
	}

	public record Bill(UUID patientId, String patientName, String hospitalNumber, long dueKobo, List<Line> due,
			List<Paid> paid, boolean onlinePayment, long depositLeftKobo, List<Deposit> deposits, List<Refund> refunds,
			boolean onlineLive, Scheme scheme, List<Line> covered) {
	}

	public record PickCharges(@NotEmpty List<UUID> chargeIds) {
	}

	public record DeskPayment(@NotEmpty List<UUID> chargeIds, @NotNull Payment.Method method) {
	}

	public record Started(String reference, String payUrl, long amountKobo) {
	}

	public record PaymentState(String reference, Payment.Status status, String receipt, long amountKobo) {
	}

	public record Receipt(String receipt, String reference, String patientName, String hospitalNumber, long amountKobo,
			Payment.Method method, String channel, OffsetDateTime paidAt, List<Line> lines) {
	}

	/**
	 * takenKobo is new money in: payments (not from a deposit) and deposits. takenByKind
	 * counts lines paid in the period, from a deposit or not. refundedKobo went back out;
	 * depositsHeldKobo is left on deposits now.
	 */
	public record Money(String period, long takenKobo, long owedKobo, Map<Charge.Kind, Long> takenByKind,
			Map<Payment.Method, Long> takenByMethod, Map<Charge.Kind, Long> owedByKind, long payments, long needsReview,
			long depositsTakenKobo, long depositsHeldKobo, long refundedKobo, long discountedKobo) {
	}

	/** Prices the screens show before something is ordered. */
	public record Prices(Map<String, Long> bedNight, long theatreHour, long clinicVisit, Map<String, Long> lab) {
	}

}
