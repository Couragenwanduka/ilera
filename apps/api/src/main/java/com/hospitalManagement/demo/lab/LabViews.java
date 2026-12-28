package com.hospitalManagement.demo.lab;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What the lab endpoints send and receive. */
public final class LabViews {

	private LabViews() {
	}

	public record TestItem(String label, String unit) {
	}

	public record Test(String code, String name, String kind, List<TestItem> items) {
	}

	public record Order(UUID id, String reference, PatientSummary patient, String testCode, String testName,
			String kind, String priority, String status, String note, String orderedBy, OffsetDateTime orderedAt,
			UUID resultId) {
	}

	/** A past reading of the same thing, for the trend. Oldest first. */
	public record Point(OffsetDateTime at, BigDecimal value) {
	}

	public record Value(String label, String value, String unit, String range, String flag, List<Point> history) {
	}

	/**
	 * criticalUnseen: a critical value the ordering doctor has not yet said they have
	 * seen.
	 */
	public record ResultSummary(UUID id, Order order, OffsetDateTime reportedAt, String worstFlag, boolean signed,
			boolean criticalUnseen, boolean corrected) {
	}

	public record Result(UUID id, Order order, String summary, OffsetDateTime reportedAt, String reportedBy,
			List<Value> values, String worstFlag, OffsetDateTime signedAt, String signedBy, String patientMessage,
			OffsetDateTime criticalSeenAt, String criticalSeenBy, List<Correction> corrections) {
	}

	/** One line of a report as it was before a correction. */
	public record OldValue(String label, String value, String unit, String range, String flag) {
	}

	/** wasSigned: the correction took back a sign-off. */
	public record Correction(OffsetDateTime at, String by, String reason, String oldSummary, List<OldValue> oldValues,
			boolean wasSigned, String wasSignedBy) {
	}

	public record Correct(@NotBlank @Size(max = 300) String reason, @NotNull @Valid Report report) {
	}

	/** What a patient sees: only signed results, with the doctor's message. */
	public record PatientResult(UUID id, String reference, String testName, String kind, OffsetDateTime reportedAt,
			OffsetDateTime signedAt, String signedBy, String message, List<Value> values) {
	}

	public record NewOrder(@NotNull UUID patientId, UUID visitId,
			@NotEmpty @Size(max = 10) List<@NotBlank String> tests, @NotNull LabOrder.Priority priority,
			@Size(max = 500) String note) {
	}

	public record ReportLine(@NotBlank @Size(max = 80) String label, @NotBlank @Size(max = 80) String value,
			@Size(max = 20) String unit, @Size(max = 80) String range, @NotNull LabResultValue.Flag flag) {
	}

	public record Report(@Size(max = 1000) String summary, @NotEmpty @Size(max = 40) List<@Valid ReportLine> values) {
	}

	public record SignOff(@NotBlank @Size(max = 2000) String patientMessage) {
	}

}
