package com.hospitalManagement.demo.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The hospital runs on Lagos time. Inject the Clock rather than calling now(), so tests
 * can move time.
 */
@Configuration
public class ClockConfig {

	public static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");

	@Bean
	public Clock clock() {
		return Clock.system(LAGOS);
	}

}
