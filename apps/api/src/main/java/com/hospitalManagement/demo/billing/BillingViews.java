package com.hospitalManagement.demo.billing;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

/** What the billing endpoints send and take. Money is in kobo; the apps format it as naira. */
public final class BillingViews {

	private BillingViews() {
	}

	public record Line(UUID id, Charge.Kind kind, String description, int quantity, long unitKobo, long amountKobo,
			OffsetDateTime createdAt) {
	}

	public record Paid(String receipt, String reference, long amountKobo, Payment.Method method, String channel,
			OffsetDateTime paidAt, List<String> items) {
	}

	public record Bill(UUID patientId, String patientName, String hospitalNumber, long dueKobo, List<Line> due,
			List<Paid> paid, boolean onlinePayment) {
	}

	public record PickCharges(@NotEmpty List<UUID> chargeIds) {
	}

	public record DeskPayment(@NotEmpty List<UUID> chargeIds, @NotNull Payment.Method method) {
	}

	public record Started(String reference, String payUrl, long amountKobo) {
	}

	public record PaymentState(String reference, Payment.Status status, String receipt, long amountKobo) {
	}

	public record Receipt(String receipt, String reference, String patientName, String hospitalNumber,
			long amountKobo, Payment.Method method, String channel, OffsetDateTime paidAt, List<Line> lines) {
	}

	public record Money(String period, long takenKobo, long owedKobo, Map<Charge.Kind, Long> takenByKind,
			Map<Payment.Method, Long> takenByMethod, Map<Charge.Kind, Long> owedByKind, long payments,
			long needsReview) {
	}

	/** Prices the screens show before something is ordered. */
	public record Prices(Map<String, Long> bedNight, long theatreHour, long clinicVisit, Map<String, Long> lab) {
	}

}
