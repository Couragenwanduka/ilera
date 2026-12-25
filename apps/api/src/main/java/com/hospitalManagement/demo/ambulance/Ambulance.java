package com.hospitalManagement.demo.ambulance;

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

/** A van. AVAILABLE → ON_JOB → CLEANING → AVAILABLE; OFF_ROAD while it is being fixed. */
@Entity
@Table(name = "ambulance")
@Getter
@Setter
@NoArgsConstructor
public class Ambulance {

	public enum State {

		AVAILABLE, ON_JOB, CLEANING, OFF_ROAD

	}

	@Id
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false, updatable = false)
	private String callSign;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private State state;

	private String note;

	@Column(nullable = false, updatable = false)
	private int position;

}
