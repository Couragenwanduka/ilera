package com.hospitalManagement.demo.records;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** What the patient record screens read and send. */
public final class RecordViews {

	private RecordViews() {
	}

	/**
	 * The whole record a doctor or nurse opens. Contact details stay hidden except the
	 * next of kin, masked.
	 */
	public record Record(PatientSummary patient, LocalDate dateOfBirth, LocalDate patientSince, List<Allergy> allergies,
			List<Vitals> vitals, List<VisitLine> visits, List<Medicine> medicines, List<ResultLine> results,
			List<Stay> stays, NextOfKin nextOfKin, List<CallNote> callNotes) {
	}

	/**
	 * A note from a staff call or online visit, saved to the record by whoever wrote it.
	 */
	public record CallNote(OffsetDateTime at, String by, String with, String body) {
	}

	public record Allergy(UUID id, String substance, String reaction, OffsetDateTime recordedAt, String recordedBy) {
	}

	public record Vitals(OffsetDateTime at, Integer systolic, Integer diastolic, Integer pulse, BigDecimal temperature,
			Integer spo2, Integer respRate, BigDecimal weightKg, Integer news2) {
	}

	/**
	 * A finished or open visit, with the doctor's diagnosis and notes when there is a
	 * note.
	 */
	public record VisitLine(UUID id, OffsetDateTime arrivedAt, String doctor, String department, String reason,
			String status, String diagnosis, String notes) {
	}

	public record Medicine(String name, String strength, String form, String directions, int quantity,
			OffsetDateTime prescribedAt, String prescribedBy, String status, String reference) {
	}

	public record ResultLine(UUID orderId, UUID resultId, String reference, String test, String status,
			OffsetDateTime orderedAt, OffsetDateTime reportedAt, OffsetDateTime signedAt) {
	}

	public record Stay(UUID id, String ward, String bed, String status, String reason, OffsetDateTime requestedAt,
			OffsetDateTime admittedAt, OffsetDateTime dischargedAt) {
	}

	/** The full number is never sent: staff call through the hospital line. */
	public record NextOfKin(String name, String relationship, String phoneEnd) {
	}

	public record NewAllergy(@NotBlank @Size(max = 120) String substance, @Size(max = 255) String reaction) {
	}

	/** A line on the doctor's patient list. */
	public record MyPatient(PatientSummary patient, OffsetDateTime lastSeen, LocalDate nextDate, LocalTime nextTime,
			String onWard) {
	}

}
