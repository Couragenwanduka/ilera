package com.hospitalManagement.demo.models;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.Test;

class DeidentifiedCopyTest {

	@Test
	void agesAreFiveYearBands() {
		assertThat(DeidentifiedCopy.band(0)).isEqualTo("0-4");
		assertThat(DeidentifiedCopy.band(39)).isEqualTo("35-39");
		assertThat(DeidentifiedCopy.band(40)).isEqualTo("40-44");
		assertThat(DeidentifiedCopy.band(94)).isEqualTo("90+");
		assertThat(DeidentifiedCopy.band(null)).isNull();
	}

	@Test
	void everyShiftIsOneToTwentySixWeeksAndNeverZero() {
		Set<Integer> seen = new HashSet<>();
		for (int b = 0; b < 256; b++) {
			int w = DeidentifiedCopy.weeks(new byte[] { 1, (byte) b });
			assertThat(Math.abs(w)).isBetween(1, 26);
			seen.add(w);
		}
		assertThat(seen).hasSize(52);
	}

}
