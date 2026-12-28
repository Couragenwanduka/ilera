package com.hospitalManagement.demo.theatre;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TheatreViews {

	private TheatreViews() {
	}

	public record CheckView(String key, boolean done, String doneBy, OffsetDateTime doneAt) {
	}

	public record SurgeryView(UUID id, PatientSummary patient, String procedure, String urgency, UUID theatreId,
			String theatre, OffsetDateTime startsAt, OffsetDateTime endsAt, String surgeon, String status,
			List<CheckView> checks, OffsetDateTime startedAt, OffsetDateTime finishedAt) {
	}

	public record TheatreRow(UUID id, String name) {
	}

	public record Day(LocalDate date, List<TheatreRow> theatres, List<SurgeryView> surgeries) {
	}

	public record Slot(UUID theatreId, String theatre, OffsetDateTime startsAt) {
	}

	public record ClosureView(UUID id, UUID theatreId, String theatre, OffsetDateTime from, OffsetDateTime to,
			String reason, String setBy, OffsetDateTime setAt) {
	}

	/** theatreId null closes every theatre. */
	public record NewClosure(UUID theatreId, @jakarta.validation.constraints.NotNull OffsetDateTime from,
			@jakarta.validation.constraints.NotNull OffsetDateTime to,
			@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 160) String reason) {
	}

	public record NewSurgery(@NotNull UUID patientId, @NotBlank @Size(max = 160) String procedure,
			@Min(15) @Max(480) int minutes, @NotNull Surgery.Urgency urgency, @NotNull UUID theatreId,
			@NotNull OffsetDateTime startsAt) {
	}

	public record Tick(boolean done) {
	}

}
