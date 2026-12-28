package com.hospitalManagement.demo.security;

/** One thing a family link can allow. The person acted for turns each on or off. */
public enum FamilyScope {

	/** Book, change and cancel visits, and see them. */
	VISITS("can_visits"),
	/** See the bill and pay it. */
	BILL("can_bill"),
	/** Follow a stay in hospital: ward, bed and day. */
	STAY("can_stay"),
	/** Call an ambulance for them, book a trip, and follow one on the way. */
	AMBULANCE("can_ambulance");

	private final String column;

	FamilyScope(String column) {
		this.column = column;
	}

	/** A fixed column name, never from input, so it is safe to put in SQL. */
	public String column() {
		return column;
	}

}
