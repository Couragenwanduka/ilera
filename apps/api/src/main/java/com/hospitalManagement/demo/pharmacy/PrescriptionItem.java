package com.hospitalManagement.demo.pharmacy;

import java.util.UUID;

import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "prescription_item")
@Getter
@Setter
@NoArgsConstructor
public class PrescriptionItem {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "prescription_id", nullable = false, updatable = false)
	private Prescription prescription;

	@Column(nullable = false, updatable = false)
	private int position;

	@ManyToOne(fetch = FetchType.EAGER, optional = false)
	@JoinColumn(name = "medicine_id", nullable = false, updatable = false)
	private Medicine medicine;

	/** What goes on the label, in the doctor's words. */
	@Column(nullable = false, updatable = false, length = 300)
	private String directions;

	@Column(nullable = false, updatable = false)
	private int quantity;

}
