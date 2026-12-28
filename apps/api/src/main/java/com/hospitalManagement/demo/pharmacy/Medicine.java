package com.hospitalManagement.demo.pharmacy;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A medicine the pharmacy stocks. in_stock changes only with a StockMovement beside it.
 */
@Entity
@Table(name = "medicine")
@Getter
@Setter
@NoArgsConstructor
public class Medicine {

	@Id
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	@Column(nullable = false)
	private String name;

	@Column(nullable = false)
	private String strength;

	@Column(nullable = false)
	private String form;

	@Column(nullable = false)
	private String shelf;

	@Column(nullable = false)
	private int inStock;

	@Column(nullable = false)
	private int reorderLevel;

	/**
	 * The allergy this medicine belongs to, e.g. "penicillin". Null when none is known.
	 */
	private String allergyGroup;

	@Column(nullable = false)
	private boolean active;

	public String label() {
		return name + " " + strength;
	}

}
