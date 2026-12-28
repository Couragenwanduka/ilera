package com.hospitalManagement.demo.visits;

import java.util.ArrayList;
import java.util.List;

import com.hospitalManagement.demo.visits.VitalSigns.Consciousness;

/**
 * The National Early Warning Score 2 (Royal College of Physicians, 2017), worked out from
 * one set of readings. It is a prompt for a clinician, never a decision: the clinician
 * always decides.
 *
 * <p>
 * NEEDS CLINICAL REVIEW before real use. The bands and thresholds below follow the
 * published NEWS2 chart, and the response lines are a short paraphrase of its clinical
 * response. The hospital's clinical lead must check them against the chart and the
 * hospital's escalation policy.
 *
 * <p>
 * Limits, on purpose:
 * <ul>
 * <li>Only SpO2 scale 1. Scale 2 (target 88–92%, for patients with hypercapnic
 * respiratory failure) is a clinician's choice per patient and is not recorded yet, so
 * those patients score higher than they should. That errs towards more alerts, not
 * fewer.</li>
 * <li>Not for children under 16. Not validated in pregnancy; the screen says so, since
 * pregnancy is not recorded.</li>
 * <li>A missing reading is not counted, so a partial score is a minimum ("at
 * least").</li>
 * </ul>
 */
public final class News2 {

	public static final String RULE = "NEWS2, SpO2 scale 1";

	public enum Band {

		/** 0–4 with no single reading scoring 3. */
		LOW,
		/** 0–4, but one reading scores 3 on its own. */
		LOW_MEDIUM,
		/** 5–6. */
		MEDIUM,
		/** 7 or more. */
		HIGH

	}

	/**
	 * @param score the total, or null when NEWS2 does not apply (see notFor)
	 * @param complete false when a reading is missing: the score is then a minimum
	 * @param missing readings not taken, in plain words
	 * @param red readings that score 3 on their own
	 * @param response what to do, for the nurse and doctor
	 * @param notFor why NEWS2 does not apply to this patient, or null
	 */
	public record Result(Integer score, Band band, boolean complete, List<String> missing, List<String> red,
			String response, String notFor, String rule) {
	}

	private News2() {
	}

	/**
	 * Scores one set of readings. {@code age} may be null when the date of birth is
	 * unknown.
	 */
	public static Result score(VitalSigns s, Integer age) {
		if (age != null && age < 16) {
			return new Result(null, null, false, List.of(), List.of(), null, "NEWS2 is not used for children under 16.",
					RULE);
		}
		int total = 0;
		List<String> missing = new ArrayList<>();
		List<String> red = new ArrayList<>();

		total += part(respRate(s.getRespRate()), "Breathing", missing, red);
		total += part(spo2(s.getSpo2()), "Oxygen level", missing, red);
		total += part(s.getOnOxygen() == null ? null : s.getOnOxygen() ? 2 : 0, "On oxygen or air", missing, red);
		total += part(systolic(s.getSystolic()), "Blood pressure", missing, red);
		total += part(pulse(s.getPulse()), "Pulse", missing, red);
		total += part(consciousness(s.getConsciousness()), "Alertness", missing, red);
		total += part(temperature(s.getTemperature() == null ? null : s.getTemperature().doubleValue()), "Temperature",
				missing, red);

		Band band = band(total, !red.isEmpty());
		boolean complete = missing.isEmpty();
		return new Result(total, band, complete, List.copyOf(missing), List.copyOf(red),
				response(band, total, complete), null, RULE);
	}

	static Band band(int total, boolean anyRed) {
		if (total >= 7) {
			return Band.HIGH;
		}
		if (total >= 5) {
			return Band.MEDIUM;
		}
		return anyRed ? Band.LOW_MEDIUM : Band.LOW;
	}

	private static String response(Band band, int total, boolean complete) {
		String line = switch (band) {
			case HIGH -> "Get a doctor now for an emergency review. Keep watching the patient continuously.";
			case MEDIUM -> "Tell the doctor now for an urgent review. Check again at least every hour.";
			case LOW_MEDIUM ->
				"One reading scores 3. Tell the doctor, who decides what happens next. Check again at least every hour.";
			case LOW -> total == 0 ? "Routine checks: at least every 12 hours."
					: "Check again within 4 to 6 hours. The nurse decides whether to check sooner or tell the doctor.";
		};
		return complete ? line : line + " Some readings are missing, so the real score may be higher.";
	}

	private static int part(Integer points, String label, List<String> missing, List<String> red) {
		if (points == null) {
			missing.add(label);
			return 0;
		}
		if (points == 3) {
			red.add(label);
		}
		return points;
	}

	static Integer respRate(Integer v) {
		if (v == null) {
			return null;
		}
		if (v <= 8) {
			return 3;
		}
		if (v <= 11) {
			return 1;
		}
		if (v <= 20) {
			return 0;
		}
		return v <= 24 ? 2 : 3;
	}

	/** Scale 1 only. */
	static Integer spo2(Integer v) {
		if (v == null) {
			return null;
		}
		if (v <= 91) {
			return 3;
		}
		if (v <= 93) {
			return 2;
		}
		return v <= 95 ? 1 : 0;
	}

	static Integer systolic(Integer v) {
		if (v == null) {
			return null;
		}
		if (v <= 90) {
			return 3;
		}
		if (v <= 100) {
			return 2;
		}
		if (v <= 110) {
			return 1;
		}
		return v <= 219 ? 0 : 3;
	}

	static Integer pulse(Integer v) {
		if (v == null) {
			return null;
		}
		if (v <= 40) {
			return 3;
		}
		if (v <= 50) {
			return 1;
		}
		if (v <= 90) {
			return 0;
		}
		if (v <= 110) {
			return 1;
		}
		return v <= 130 ? 2 : 3;
	}

	static Integer consciousness(Consciousness v) {
		if (v == null) {
			return null;
		}
		return v == Consciousness.ALERT ? 0 : 3;
	}

	/** Readings are kept to one decimal place, as on the chart. */
	static Integer temperature(Double v) {
		if (v == null) {
			return null;
		}
		if (v <= 35.0) {
			return 3;
		}
		if (v <= 36.0) {
			return 1;
		}
		if (v <= 38.0) {
			return 0;
		}
		return v <= 39.0 ? 1 : 2;
	}

}
