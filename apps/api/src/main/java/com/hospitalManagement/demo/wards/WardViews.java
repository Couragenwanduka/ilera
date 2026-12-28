package com.hospitalManagement.demo.wards;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class WardViews {

	private WardViews() {
	}

	public record WardSummary(UUID id, String code, String name, int beds, int occupied, int cleaning, int free,
			int closed) {
	}

	public record Stay(UUID admissionId, PatientSummary patient, String reason, List<String> carePlan, String doctor,
			OffsetDateTime admittedAt, int day) {
	}

	public record BedView(UUID id, String label, String state, Stay stay) {
	}

	public record WardDetail(WardSummary ward, List<BedView> beds) {
	}

	public record AdmissionView(UUID id, PatientSummary patient, UUID wardId, String ward, String bed, String status,
			String reason, List<String> carePlan, String requestedBy, OffsetDateTime requestedAt, String bedGivenBy,
			OffsetDateTime admittedAt, int day, String dischargedBy, OffsetDateTime dischargedAt,
			String dischargeSummary, List<BedChoice> freeBeds, Checklist checklist,
			java.time.LocalDate expectedDischarge) {
	}

	/** The doctor's new expected day home, or null to clear it. */
	public record ExpectedHome(java.time.LocalDate date) {
	}

	public record BedChoice(UUID id, String label) {
	}

	public record NewAdmission(@NotNull UUID patientId, UUID visitId, @NotNull UUID wardId,
			@NotBlank @Size(max = 500) String reason, @Size(max = 12) List<@NotBlank @Size(max = 80) String> carePlan,
			java.time.LocalDate expectedDischarge) {
	}

	public record GiveBed(@NotNull UUID bedId) {
	}

	/**
	 * The checklist is required from the discharge screen; a death closes the stay
	 * without one.
	 */
	public record Discharge(@NotBlank @Size(max = 2000) String summary, @NotNull @Valid Checklist checklist) {
	}

	public record Checklist(@NotNull @jakarta.validation.constraints.Pattern(regexp = "AT_PHARMACY|NONE") String meds,
			@NotNull @jakarta.validation.constraints.Pattern(regexp = "BOOKED|NOT_NEEDED") String followUp,
			@NotNull @jakarta.validation.constraints.Pattern(regexp = "FAMILY|TRANSPORT|OWN_WAY") String home) {
	}

}
