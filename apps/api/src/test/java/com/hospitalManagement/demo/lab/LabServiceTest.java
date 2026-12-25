package com.hospitalManagement.demo.lab;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LabServiceTest {

	@Test
	void onlyPlainNumbersCountAsNumbers() {
		assertThat(LabService.numberIn("5.9")).isEqualByComparingTo("5.9");
		assertThat(LabService.numberIn("8,1 %")).isEqualByComparingTo("8.1");
		assertThat(LabService.numberIn("Clear")).isNull();
		assertThat(LabService.numberIn("3.5-5.0")).isNull();
	}

}
