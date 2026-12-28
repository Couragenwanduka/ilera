package com.hospitalManagement.demo.models;

import java.util.List;

/**
 * A short card for every model or rule that makes a prediction: what it is, what it is
 * measured against, and its limits. Shown to the admin next to how it has done so far.
 */
public final class ModelCards {

	private ModelCards() {
	}

	public record Card(String model, String version, String name, String kind, String mode, String what,
			String measuredBy, String limits) {
	}

	public static final Card NEWS2 = new Card("news2", "1", "Early-warning score (NEWS2)", "Published rule", "LIVE",
			"Scores each set of clinic vitals with the NEWS2 chart (oxygen scale 1).",
			"Whether the patient was admitted to a ward within 2 days of the reading.",
			"Needs a clinical lead's review. No scale 2. Admission is a rough stand-in for getting worse: some sick "
					+ "patients are sent elsewhere or go home.");

	public static final Card MISSED = new Card("missed", "1", "Missed-appointment chance", "Counting rule", "LIVE",
			"Each patient's missed and kept bookings, pulled towards the usual rate. Feeds the desk's reminder list.",
			"Whether the booking ended missed or kept (Brier score: 0 is perfect, 0.25 is a coin toss).",
			"Online visits never close their booking, so they are not measured. Cancelled bookings are left out.");

	public static final Card BEDS = new Card("beds", "1", "Beds in use each night", "Counting rule", "LIVE",
			"From the doctor's expected day home, or the ward's usual stay. Feeds the bed outlook.",
			"Beds actually in use on the ward at 8 pm on the night, by how many days ahead it was guessed.",
			"New admissions are not guessed, so it runs low on busy days. Measured only if the log runs that evening.");

	public static final Card STOCK = new Card("stock", "1", "Medicine used in the next 7 days", "Counting rule", "LIVE",
			"The last 4 weeks' average use, times 7. Feeds the stock page's days left.",
			"What was actually given out in those 7 days.",
			"No supplier delivery times or seasons. Only medicines with a week of records are guessed.");

	/**
	 * The trained model, every version together ("*"). Asked quietly next to the rule
	 * above.
	 */
	public static final Card MISSED_ML = new Card("missed-ml", "*", "Missed-appointment chance, trained model",
			"Trained model (logistic regression)", "SHADOW",
			"Learnt from the de-identified copy: past missed and kept bookings, days booked ahead, weekday, hour, "
					+ "age band, gender and specialty. Asked only for patients who said yes to model training.",
			"The same as the counting rule, on the same bookings, so the two can be compared.",
			"Staff never see it. It goes live only after a person decides so and the code changes; nothing here "
					+ "makes it live. A model trained on made-up data says nothing about real patients.");

	/**
	 * The trained deterioration model, every version together. Asked quietly about new
	 * readings.
	 */
	public static final Card DETERIORATION_ML = new Card("deterioration-ml", "*", "Getting worse, trained model",
			"Trained model (gradient boosting)", "SHADOW",
			"From one set of vitals, the age band and gender: the chance of being admitted to a ward within 2 days. "
					+ "Asked within the hour after a reading, only for patients who said yes to model training.",
			"The same as the NEWS2 score, on the same readings, so the two can be compared.",
			"Staff never see it and it never replaces NEWS2. Admission is a rough stand-in for getting worse. "
					+ "Synthea's made-up patients are admitted for reasons unrelated to their vitals, so a model "
					+ "trained on them only tests the setup. Needs clinical review before anything else.");

	public static final List<Card> ALL = List.of(NEWS2, DETERIORATION_ML, MISSED, MISSED_ML, BEDS, STOCK);

}
