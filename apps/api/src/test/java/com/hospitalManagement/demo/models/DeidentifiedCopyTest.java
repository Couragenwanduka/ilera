package com.hospitalManagement.demo.models;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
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

	@Test
	void smallGroupsGetCoarserUntilEachHasAtLeastTheMinimum() {
		List<Integer> years = new ArrayList<>();
		List<String> genders = new ArrayList<>();
		// Five women aged 30-34: big enough, left alone.
		for (int i = 0; i < 5; i++) {
			years.add(31);
			genders.add("FEMALE");
		}
		// Three men in 20-24 and two in 35-39: each 5-year group is too small, but
		// together
		// they make five men aged 20-39.
		for (int i = 0; i < 3; i++) {
			years.add(22);
			genders.add("MALE");
		}
		years.add(36);
		genders.add("MALE");
		years.add(38);
		genders.add("MALE");
		// One 97-year-old woman: alone at every step, so she is left out.
		years.add(97);
		genders.add("FEMALE");

		List<DeidentifiedCopy.Published> out = DeidentifiedCopy.smallGroups(years, genders, 5);

		for (int i = 0; i < 5; i++) {
			assertThat(out.get(i)).isEqualTo(new DeidentifiedCopy.Published("30-34", "FEMALE", false, false));
		}
		for (int i = 5; i < 10; i++) {
			assertThat(out.get(i)).isEqualTo(new DeidentifiedCopy.Published("20-39", "MALE", true, false));
		}
		assertThat(out.get(10).tooRare()).isTrue();
	}

	@Test
	void wideBandsAreTwentyYears() {
		assertThat(DeidentifiedCopy.wideBand(5)).isEqualTo("0-19");
		assertThat(DeidentifiedCopy.wideBand(39)).isEqualTo("20-39");
		assertThat(DeidentifiedCopy.wideBand(85)).isEqualTo("80+");
		assertThat(DeidentifiedCopy.wideBand(null)).isNull();
	}

}
