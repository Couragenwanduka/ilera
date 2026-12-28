package com.hospitalManagement.demo.wards;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * FREE → OCCUPIED (bed given) → CLEANING (patient left) → FREE (a nurse marks it clean).
 */
@Entity
@Table(name = "bed")
@Getter
@Setter
@NoArgsConstructor
public class Bed {

	public enum State {

		FREE, OCCUPIED, CLEANING, CLOSED

	}

	@Id
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private UUID wardId;

	@Column(nullable = false, updatable = false)
	private String label;

	@Column(nullable = false, updatable = false)
	private int position;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private State state;

}
