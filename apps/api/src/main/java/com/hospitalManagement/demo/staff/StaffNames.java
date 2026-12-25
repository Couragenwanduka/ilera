package com.hospitalManagement.demo.staff;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorRepository;

/** How a staff member is named on screens: "Nurse Funke", "Dr Okafor", "Grace Obi". */
@Component
public class StaffNames {

	private final StaffRepository staff;

	private final DoctorRepository doctors;

	public StaffNames(StaffRepository staff, DoctorRepository doctors) {
		this.staff = staff;
		this.doctors = doctors;
	}

	public static String doctor(Doctor d) {
		return d == null ? null : "Dr " + d.getLastName();
	}

	/** The name for any staff id, or null if it is not staff (for example a patient). */
	public String of(UUID id) {
		if (id == null) {
			return null;
		}
		var s = staff.findById(id);
		if (s.isPresent()) {
			return switch (s.get().getRole()) {
				case NURSE -> "Nurse " + s.get().getFirstName();
				default -> s.get().getFirstName() + " " + s.get().getLastName();
			};
		}
		return doctors.findById(id).map(StaffNames::doctor).orElse(null);
	}

}
