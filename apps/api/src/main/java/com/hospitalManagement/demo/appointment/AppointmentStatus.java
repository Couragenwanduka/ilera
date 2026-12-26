package com.hospitalManagement.demo.appointment;

public enum AppointmentStatus {
    PENDING,
    CONFIRMED,
    CANCELLED,
    COMPLETED,
    /** The patient did not come. Marked by the front desk. */
    MISSED
}
