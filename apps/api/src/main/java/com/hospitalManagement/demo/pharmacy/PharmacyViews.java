package com.hospitalManagement.demo.pharmacy;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What the pharmacy endpoints send and receive. */
public final class PharmacyViews {

	private PharmacyViews() {
	}

	public record MedicineView(UUID id, String name, String strength, String form, String shelf, int inStock,
			int reorderLevel, boolean low) {
	}

	public record Item(String medicine, String form, String shelf, String directions, int quantity) {
	}

	public record Rx(UUID id, String reference, PatientSummary patient, LocalDate dateOfBirth, UUID visitId,
			String prescribedBy, OffsetDateTime prescribedAt, String status, List<Item> items, String preparedBy,
			OffsetDateTime preparingAt, String checkedBy, OffsetDateTime readyAt, String handedBy,
			OffsetDateTime collectedAt) {
	}

	public record Queue(List<Rx> fresh, List<Rx> preparing, List<Rx> ready) {
	}

	public record NewItem(@NotNull UUID medicineId, @NotBlank @Size(max = 300) String directions,
			@Min(1) @Max(1000) int quantity) {
	}

	public record NewRx(@NotNull UUID patientId, UUID visitId, @NotEmpty @Size(max = 10) List<@Valid NewItem> items) {
	}

	public record Count(@Min(0) @Max(1_000_000) int inStock) {
	}

}
