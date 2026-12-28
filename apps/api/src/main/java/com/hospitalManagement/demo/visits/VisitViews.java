package com.hospitalManagement.demo.visits;

import java.math.BigDecimal;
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

/** What the visit endpoints send and receive. Names only, no contact details. */
public final class VisitViews {

	private VisitViews() {
	}

	public record PatientSummary(UUID id, String name, String hospitalNumber, Integer age, String gender,
			List<String> allergies) {
	}

	/**
	 * One set of readings. news2 is the early-warning score worked out from it;
	 * previousScore is the score of the reading before it on the same visit, so screens
	 * can show whether it is rising.
	 */
	public record Reading(Integer systolic, Integer diastolic, Integer pulse, BigDecimal temperature, Integer spo2,
			Integer respRate, Boolean onOxygen, VitalSigns.Consciousness consciousness, BigDecimal weightKg,
			String note, boolean sent, OffsetDateTime recordedAt, String recordedBy, News2.Result news2,
			Integer previousScore) {
	}

	/** A line on the front desk list: a booking (maybe not here yet) or a walk-in. */
	public record DeskRow(UUID appointmentId, UUID visitId, String time, PatientSummary patient, String doctorName,
			String kind, String priority, String status, OffsetDateTime arrivedAt, String reason, News2.Result news2) {
	}

	public record QueueItem(UUID visitId, PatientSummary patient, String doctorName, String appointmentTime,
			String reason, String priority, String status, OffsetDateTime arrivedAt, boolean hasVitals,
			News2.Result news2) {
	}

	public record VisitDetail(UUID id, PatientSummary patient, String doctorName, String appointmentTime, String reason,
			String kind, String priority, String status, OffsetDateTime arrivedAt, OffsetDateTime seenAt,
			Reading vitals) {
	}

	public record DoctorDay(String doctorName, VisitDetail withYou, List<DeskRow> upNext, int visitsLeft) {
	}

	public record CheckIn(@NotNull UUID appointmentId) {
	}

	public record WalkIn(@NotBlank @Size(max = 120) String name, @Size(max = 20) String phone,
			@Size(max = 500) String reason, @NotNull Visit.Priority priority) {
	}

	/** Ranges match the database checks: anything outside is a typo, not a reading. */
	public record NewReading(@Min(40) @Max(300) Integer systolic, @Min(20) @Max(200) Integer diastolic,
			@Min(20) @Max(250) Integer pulse, @DecimalMin("30") @DecimalMax("45") BigDecimal temperature,
			@Min(50) @Max(100) Integer spo2, @Min(4) @Max(80) Integer respRate, Boolean onOxygen,
			VitalSigns.Consciousness consciousness, @DecimalMin("0.5") @DecimalMax("400") BigDecimal weightKg,
			@Size(max = 2000) String note, boolean send) {
	}

}
