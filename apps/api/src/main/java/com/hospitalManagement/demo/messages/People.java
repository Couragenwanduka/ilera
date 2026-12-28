package com.hospitalManagement.demo.messages;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.staff.StaffRepository;

/** Who an id belongs to, named as screens show it. Admins do not use messages. */
@Component
public class People {

	public record Person(UUID id, String name, Role role, String sub) {
		public boolean patient() {
			return role == Role.PATIENT;
		}
	}

	private final StaffRepository staff;

	private final DoctorRepository doctors;

	private final PatientRepository patients;

	public People(StaffRepository staff, DoctorRepository doctors, PatientRepository patients) {
		this.staff = staff;
		this.doctors = doctors;
		this.patients = patients;
	}

	/** The person, or null when the id is nobody who can message. */
	public Person find(UUID id) {
		var s = staff.findById(id);
		if (s.isPresent()) {
			var x = s.get();
			if (!x.isActive()) {
				return null;
			}
			String name = x.getRole() == Role.NURSE ? "Nurse " + x.getFirstName()
					: x.getFirstName() + " " + x.getLastName();
			String role = switch (x.getRole()) {
				case NURSE -> "Nurse";
				case PHARMACIST -> "Pharmacist";
				case CREW -> "Ambulance crew";
				case LAB -> "Lab";
				default -> "Staff";
			};
			return new Person(id, name, x.getRole(), role + " · " + x.getUnit());
		}
		var d = doctors.findById(id);
		if (d.isPresent()) {
			return new Person(id, StaffNames.doctor(d.get()), Role.DOCTOR, d.get().getSpecialization());
		}
		return patients.findById(id)
			.map((p) -> new Person(id, p.getFirstName() + " " + p.getLastName(), Role.PATIENT, "Patient"))
			.orElse(null);
	}

}
