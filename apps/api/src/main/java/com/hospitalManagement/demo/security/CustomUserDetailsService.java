package com.hospitalManagement.demo.security;

import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.UUID;

import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.admin.AdminRepository;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffRepository;
import com.hospitalManagement.demo.utils.EncryptService;

/**
 * Finds an account by the SHA-256 hash of its email. Tables are checked in a fixed order
 * (admin, doctor, staff, patient) so one email always gets the same role.
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

	private final AdminRepository adminRepository;

	private final DoctorRepository doctorRepository;

	private final StaffRepository staffRepository;

	private final PatientRepository patientRepository;

	private final EncryptService encryptService;

	public CustomUserDetailsService(AdminRepository adminRepository, DoctorRepository doctorRepository,
			StaffRepository staffRepository, PatientRepository patientRepository, EncryptService encryptService) {
		this.adminRepository = adminRepository;
		this.doctorRepository = doctorRepository;
		this.staffRepository = staffRepository;
		this.patientRepository = patientRepository;
		this.encryptService = encryptService;
	}

	@Override
	public SignedInUser loadUserByUsername(String email) throws UsernameNotFoundException {
		String hash;
		try {
			hash = encryptService.hash(email);
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}

		var admin = adminRepository.findByEmailHash(hash);
		if (admin.isPresent()) {
			var a = admin.get();
			return new SignedInUser(email, a.getPassword(), a.getId(), a.getFirstName(), a.getLastName(), Role.ADMIN);
		}
		var doctor = doctorRepository.findByEmailHash(hash);
		if (doctor.isPresent()) {
			var d = doctor.get();
			return new SignedInUser(email, d.getPassword(), d.getId(), d.getFirstName(), d.getLastName(), Role.DOCTOR);
		}
		var staff = staffRepository.findByEmailHashAndActiveTrue(hash);
		if (staff.isPresent()) {
			var s = staff.get();
			return new SignedInUser(email, s.getPassword(), s.getId(), s.getFirstName(), s.getLastName(), s.getRole());
		}
		var patient = patientRepository.findByEmailHash(hash);
		// A patient who has died can no longer sign in.
		if (patient.isPresent() && patient.get().getDiedAt() == null) {
			var p = patient.get();
			return new SignedInUser(email, p.getPassword(), p.getId(), p.getFirstName(), p.getLastName(), Role.PATIENT);
		}
		// No email in the message: it would end up in logs.
		throw new UsernameNotFoundException("No account for that email");
	}

	/**
	 * Who signed in with a staff PIN. Their email is decrypted because the token is
	 * issued for it.
	 */
	public SignedInUser loadById(Role role, UUID id) {
		try {
			return switch (role) {
				case DOCTOR -> {
					var d = doctorRepository.findById(id).orElseThrow();
					yield new SignedInUser(plain(d.getEmail(), d.getIv()), d.getPassword(), d.getId(), d.getFirstName(),
							d.getLastName(), Role.DOCTOR);
				}
				case ADMIN -> {
					var a = adminRepository.findById(id).orElseThrow();
					yield new SignedInUser(plain(a.getEmail(), a.getIv()), a.getPassword(), a.getId(), a.getFirstName(),
							a.getLastName(), Role.ADMIN);
				}
				case NURSE, PHARMACIST, CREW, LAB -> {
					var s = staffRepository.findById(id).filter(x -> x.isActive()).orElseThrow();
					yield new SignedInUser(plain(s.getEmail(), s.getIv()), s.getPassword(), s.getId(), s.getFirstName(),
							s.getLastName(), s.getRole());
				}
				case PATIENT -> throw new IllegalArgumentException("Patients do not sign in with a staff PIN");
			};
		}
		catch (java.util.NoSuchElementException e) {
			throw new UsernameNotFoundException("No account for that staff number");
		}
	}

	private String plain(String encrypted, String iv) {
		try {
			return encryptService.decrypt(encrypted, Base64.getDecoder().decode(iv));
		}
		catch (Exception e) {
			throw new IllegalStateException("Could not read the account email", e);
		}
	}

}
