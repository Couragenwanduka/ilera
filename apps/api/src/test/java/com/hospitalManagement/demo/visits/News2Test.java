package com.hospitalManagement.demo.visits;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import com.hospitalManagement.demo.visits.News2.Band;
import com.hospitalManagement.demo.visits.VitalSigns.Consciousness;

/** Every boundary of the published NEWS2 chart (SpO2 scale 1), one step either side. */
class News2Test {

	@Test
	void respirationRate() {
		assertThat(News2.respRate(8)).isEqualTo(3);
		assertThat(News2.respRate(9)).isEqualTo(1);
		assertThat(News2.respRate(11)).isEqualTo(1);
		assertThat(News2.respRate(12)).isEqualTo(0);
		assertThat(News2.respRate(20)).isEqualTo(0);
		assertThat(News2.respRate(21)).isEqualTo(2);
		assertThat(News2.respRate(24)).isEqualTo(2);
		assertThat(News2.respRate(25)).isEqualTo(3);
	}

	@Test
	void oxygenSaturationScale1() {
		assertThat(News2.spo2(91)).isEqualTo(3);
		assertThat(News2.spo2(92)).isEqualTo(2);
		assertThat(News2.spo2(93)).isEqualTo(2);
		assertThat(News2.spo2(94)).isEqualTo(1);
		assertThat(News2.spo2(95)).isEqualTo(1);
		assertThat(News2.spo2(96)).isEqualTo(0);
	}

	@Test
	void systolicBloodPressure() {
		assertThat(News2.systolic(90)).isEqualTo(3);
		assertThat(News2.systolic(91)).isEqualTo(2);
		assertThat(News2.systolic(100)).isEqualTo(2);
		assertThat(News2.systolic(101)).isEqualTo(1);
		assertThat(News2.systolic(110)).isEqualTo(1);
		assertThat(News2.systolic(111)).isEqualTo(0);
		assertThat(News2.systolic(219)).isEqualTo(0);
		assertThat(News2.systolic(220)).isEqualTo(3);
	}

	@Test
	void pulse() {
		assertThat(News2.pulse(40)).isEqualTo(3);
		assertThat(News2.pulse(41)).isEqualTo(1);
		assertThat(News2.pulse(50)).isEqualTo(1);
		assertThat(News2.pulse(51)).isEqualTo(0);
		assertThat(News2.pulse(90)).isEqualTo(0);
		assertThat(News2.pulse(91)).isEqualTo(1);
		assertThat(News2.pulse(110)).isEqualTo(1);
		assertThat(News2.pulse(111)).isEqualTo(2);
		assertThat(News2.pulse(130)).isEqualTo(2);
		assertThat(News2.pulse(131)).isEqualTo(3);
	}

	@Test
	void temperature() {
		assertThat(News2.temperature(35.0)).isEqualTo(3);
		assertThat(News2.temperature(35.1)).isEqualTo(1);
		assertThat(News2.temperature(36.0)).isEqualTo(1);
		assertThat(News2.temperature(36.1)).isEqualTo(0);
		assertThat(News2.temperature(38.0)).isEqualTo(0);
		assertThat(News2.temperature(38.1)).isEqualTo(1);
		assertThat(News2.temperature(39.0)).isEqualTo(1);
		assertThat(News2.temperature(39.1)).isEqualTo(2);
	}

	@Test
	void consciousness() {
		assertThat(News2.consciousness(Consciousness.ALERT)).isEqualTo(0);
		for (Consciousness c : new Consciousness[] { Consciousness.NEW_CONFUSION, Consciousness.VOICE,
				Consciousness.PAIN, Consciousness.UNRESPONSIVE }) {
			assertThat(News2.consciousness(c)).isEqualTo(3);
		}
	}

	@Test
	void bands() {
		assertThat(News2.band(0, false)).isEqualTo(Band.LOW);
		assertThat(News2.band(4, false)).isEqualTo(Band.LOW);
		assertThat(News2.band(3, true)).isEqualTo(Band.LOW_MEDIUM);
		assertThat(News2.band(5, false)).isEqualTo(Band.MEDIUM);
		assertThat(News2.band(6, true)).isEqualTo(Band.MEDIUM);
		assertThat(News2.band(7, false)).isEqualTo(Band.HIGH);
	}

	@Test
	void aFullSetOfNormalReadingsScoresZero() {
		News2.Result r = News2.score(reading(16, 97, false, 124, 72, Consciousness.ALERT, "36.8"), 40);
		assertThat(r.score()).isZero();
		assertThat(r.band()).isEqualTo(Band.LOW);
		assertThat(r.complete()).isTrue();
		assertThat(r.missing()).isEmpty();
	}

	@Test
	void aSickPatientScoresHighAndNamesTheRedReadings() {
		// 3 (breathing 26) + 2 (SpO2 92) + 2 (on oxygen) + 2 (BP 98) + 2 (pulse 118) + 0
		// + 1 (38.4)
		News2.Result r = News2.score(reading(26, 92, true, 98, 118, Consciousness.ALERT, "38.4"), 70);
		assertThat(r.score()).isEqualTo(12);
		assertThat(r.band()).isEqualTo(Band.HIGH);
		assertThat(r.red()).containsExactly("Breathing");
	}

	@Test
	void oneRedReadingAloneIsLowMedium() {
		News2.Result r = News2.score(reading(16, 97, false, 124, 72, Consciousness.NEW_CONFUSION, "36.8"), 40);
		assertThat(r.score()).isEqualTo(3);
		assertThat(r.band()).isEqualTo(Band.LOW_MEDIUM);
		assertThat(r.red()).containsExactly("Alertness");
	}

	@Test
	void missingReadingsMakeAMinimumScore() {
		VitalSigns s = new VitalSigns();
		s.setPulse(135);
		News2.Result r = News2.score(s, null);
		assertThat(r.score()).isEqualTo(3);
		assertThat(r.complete()).isFalse();
		assertThat(r.missing()).hasSize(6).contains("On oxygen or air", "Alertness");
		assertThat(r.response()).contains("may be higher");
	}

	@Test
	void childrenAreNotScored() {
		News2.Result r = News2.score(reading(30, 90, true, 85, 140, Consciousness.VOICE, "39.5"), 12);
		assertThat(r.score()).isNull();
		assertThat(r.notFor()).contains("under 16");
	}

	private static VitalSigns reading(int resp, int spo2, boolean oxygen, int systolic, int pulse, Consciousness c,
			String temp) {
		VitalSigns s = new VitalSigns();
		s.setRespRate(resp);
		s.setSpo2(spo2);
		s.setOnOxygen(oxygen);
		s.setSystolic(systolic);
		s.setDiastolic(60);
		s.setPulse(pulse);
		s.setConsciousness(c);
		s.setTemperature(new BigDecimal(temp));
		return s;
	}

}
