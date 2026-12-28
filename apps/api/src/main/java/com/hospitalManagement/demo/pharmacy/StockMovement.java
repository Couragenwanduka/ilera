package com.hospitalManagement.demo.pharmacy;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One change in stock. Append-only: the database refuses updates and deletes. */
@Entity
@Table(name = "stock_movement")
@Getter
@Setter
@NoArgsConstructor
public class StockMovement {

	public enum Reason {

		DISPENSED, RECEIVED, COUNTED, WRITTEN_OFF, TO_WARD

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private UUID medicineId;

	@Column(nullable = false, updatable = false)
	private int change;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 12)
	private Reason reason;

	@Column(updatable = false)
	private UUID prescriptionId;

	@Column(updatable = false)
	private UUID doneBy;

	@Column(nullable = false, updatable = false)
	private OffsetDateTime doneAt;

}
