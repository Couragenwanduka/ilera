package com.hospitalManagement.demo.doctors;

import java.time.LocalTime;
import java.util.UUID;

/**
 * What patients and other staff see about a doctor: enough to choose and book. No phone,
 * email, address, date of birth or licence number; only an admin sees the full record.
 */
public record DoctorCard(UUID id, String firstName, String lastName, String specialization, String department,
		String qualifications, LocalTime startTime, LocalTime endTime, Boolean isAvailable, String profilePictureUrl) {

	static DoctorCard of(Doctor d) {
		return new DoctorCard(d.getId(), d.getFirstName(), d.getLastName(), d.getSpecialization(), d.getDepartment(),
				d.getQualifications(), d.getStartTime(), d.getEndTime(), d.getIsAvailable(), d.getProfilePictureUrl());
	}

}
