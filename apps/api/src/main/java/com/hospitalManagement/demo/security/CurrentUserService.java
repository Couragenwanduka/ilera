package com.hospitalManagement.demo.security;

import java.security.NoSuchAlgorithmException;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.admin.AdminRepository;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.utils.EncryptService;

/** Finds who sent the request, from the email in their JWT. */
@Service
public class CurrentUserService {

	private final AdminRepository adminRepository;

	private final DoctorRepository doctorRepository;

	private final PatientRepository patientRepository;

	private final EncryptService encryptService;

	public CurrentUserService(AdminRepository adminRepository, DoctorRepository doctorRepository,
			PatientRepository patientRepository, EncryptService encryptService) {
		this.adminRepository = adminRepository;
		this.doctorRepository = doctorRepository;
		this.patientRepository = patientRepository;
		this.encryptService = encryptService;
	}

	public CurrentUser get() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
		}
		String hash;
		try {
			hash = encryptService.hash(auth.getName());
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
		// Same order as CustomUserDetailsService, so the role always matches the token.
		var admin = adminRepository.findByEmailHash(hash);
		if (admin.isPresent()) {
			var a = admin.get();
			return new CurrentUser(a.getId(), a.getFirstName(), a.getLastName(), "ROLE_ADMIN");
		}
		var doctor = doctorRepository.findByEmailHash(hash);
		if (doctor.isPresent()) {
			var d = doctor.get();
			return new CurrentUser(d.getId(), d.getFirstName(), d.getLastName(), "ROLE_DOCTOR");
		}
		var patient = patientRepository.findByEmailHash(hash);
		if (patient.isPresent()) {
			var p = patient.get();
			return new CurrentUser(p.getId(), p.getFirstName(), p.getLastName(), "ROLE_PATIENT");
		}
		throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
	}

}
