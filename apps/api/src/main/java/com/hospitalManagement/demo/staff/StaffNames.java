package com.hospitalManagement.demo.staff;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.hospitalManagement.demo.admin.AdminRepository;
import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorRepository;

/** How a staff member is named on screens: "Nurse Funke", "Dr Okafor", "Grace Obi". */
@Component
public class StaffNames {

	private final StaffRepository staff;

	private final DoctorRepository doctors;

	private final AdminRepository admins;

	public StaffNames(StaffRepository staff, DoctorRepository doctors, AdminRepository admins) {
		this.staff = staff;
		this.doctors = doctors;
		this.admins = admins;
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
		var doctor = doctors.findById(id);
		if (doctor.isPresent()) {
			return doctor(doctor.get());
		}
		// The front desk and other admins sign in from their own table.
		return admins.findById(id).map(a -> a.getFirstName() + " " + a.getLastName()).orElse(null);
	}

}
