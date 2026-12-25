package com.hospitalManagement.demo.lab;

import java.math.BigDecimal;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One line of a lab report, with the range and flag the lab gave. */
@Entity
@Table(name = "lab_result_value")
@Getter
@Setter
@NoArgsConstructor
public class LabResultValue {

	public enum Flag {

		NORMAL, HIGH, LOW, ABNORMAL, CRITICAL

	}

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "result_id", nullable = false, updatable = false)
	private LabResult result;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false, length = 80)
	private String label;

	@Column(nullable = false, length = 80)
	private String value;

	@Column(precision = 12, scale = 4)
	private BigDecimal valueNumeric;

	@Column(length = 20)
	private String unit;

	@Column(length = 80)
	private String rangeText;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Flag flag;

}
