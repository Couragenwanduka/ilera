package com.hospitalManagement.demo.appointment;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * A time a doctor is already booked. Carries no patient details, so patients may see it.
 */
public record BookedSlot(LocalDate date, LocalTime time) {

}
