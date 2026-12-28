package com.hospitalManagement.demo.ambulance;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What the ambulance endpoints send and take. */
public final class AmbulanceViews {

	private AmbulanceViews() {
	}

	public record Van(UUID id, String callSign, Ambulance.State state, String note, List<String> crew,
			String jobReference) {
	}

	public record Event(long id, OffsetDateTime at, String by, String kind, String text, Integer pulse, Integer bpSys,
			Integer bpDia, Integer spo2, Integer respRate) {
	}

	public record Handover(String mechanism, String injuries, String signs, String treatment) {
	}

	public record Job(UUID id, String reference, AmbulanceJob.Source source, AmbulanceJob.Priority priority,
			AmbulanceJob.Status status, String complaint, UUID patientId, String patientName, String hospitalNumber,
			List<String> allergies, String patientDescription, String callerName, String callerPhone,
			String locationText, Double latitude, Double longitude, String destination, String van, List<String> crew,
			OffsetDateTime createdAt, OffsetDateTime dispatchedAt, OffsetDateTime onSceneAt,
			OffsetDateTime transportingAt, OffsetDateTime atHospitalAt, OffsetDateTime closedAt, String closeReason,
			Handover handover, String acceptedBy, List<Event> events) {
	}

	public record Board(List<Van> vans, List<Job> live, List<Job> recent) {
	}

	/** What the crew phone shows: their van and its job, if any. */
	public record Crew(Van van, Job job) {
	}

	/** What a patient sees about their own request: no clinical log. */
	public record PatientTrip(String reference, AmbulanceJob.Status status, String complaint, String locationText,
			String destination, String van, List<String> crew, OffsetDateTime createdAt, OffsetDateTime dispatchedAt,
			OffsetDateTime onSceneAt, OffsetDateTime transportingAt, OffsetDateTime atHospitalAt,
			OffsetDateTime closedAt) {
	}

	public record NewCall(@NotNull AmbulanceJob.Priority priority, @NotBlank @Size(max = 160) String complaint,
			UUID patientId, @Size(max = 120) String patientDescription, @Size(max = 120) String callerName,
			@Size(max = 30) String callerPhone, @NotBlank @Size(max = 300) String locationText,
			@DecimalMin("-90") @DecimalMax("90") Double latitude,
			@DecimalMin("-180") @DecimalMax("180") Double longitude) {
	}

	public record NewRequest(@NotBlank @Size(max = 160) String complaint, boolean forSomeoneElse,
			@NotBlank @Size(max = 300) String locationText, @Size(max = 30) String phone,
			@DecimalMin("-90") @DecimalMax("90") Double latitude,
			@DecimalMin("-180") @DecimalMax("180") Double longitude) {
	}

	public record Triage(@NotNull AmbulanceJob.Priority priority) {
	}

	public record Dispatch(@NotNull UUID ambulanceId) {
	}

	public record Text(@NotBlank @Size(max = 300) String text) {
	}

	public record Destination(@NotBlank @Size(max = 160) String destination) {
	}

	public record Vitals(@Min(0) @Max(300) Integer pulse, @Min(0) @Max(300) Integer bpSys,
			@Min(0) @Max(250) Integer bpDia, @Min(0) @Max(100) Integer spo2, @Min(0) @Max(80) Integer respRate) {
	}

	public record NewHandover(@NotBlank @Size(max = 500) String mechanism, @NotBlank @Size(max = 500) String injuries,
			@NotBlank @Size(max = 500) String signs, @NotBlank @Size(max = 500) String treatment) {
	}

	public record VanState(@NotNull Ambulance.State state, @Size(max = 160) String note) {
	}

}
