package com.hospitalManagement.demo.models;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Turns on the hourly prediction log. Set MODELS_LOG_SCHEDULED=false to stop it. */
@Configuration
@EnableScheduling
public class SchedulingConfig {

}
