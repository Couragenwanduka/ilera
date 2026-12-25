package com.hospitalManagement.demo.staff;

import java.util.Base64;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.utils.EncryptService;

@Service
public class StaffService {

	private final StaffRepository repository;

	private final EncryptService encryptService;

	private final PasswordEncoder passwordEncoder;

	public StaffService(StaffRepository repository, EncryptService encryptService, PasswordEncoder passwordEncoder) {
		this.repository = repository;
		this.encryptService = encryptService;
		this.passwordEncoder = passwordEncoder;
	}

	public record NewStaff(String staffNumber, String firstName, String lastName, Role role, String unit,
			String email, String phoneNumber, String password) {
	}

	public Staff create(NewStaff n) {
		if (n.role() != Role.NURSE && n.role() != Role.PHARMACIST && n.role() != Role.CREW && n.role() != Role.LAB) {
			throw new IllegalArgumentException("Staff role must be NURSE, PHARMACIST, CREW or LAB");
		}
		try {
			byte[] iv = encryptService.generateIV();
			Staff s = new Staff();
			s.setStaffNumber(n.staffNumber());
			s.setFirstName(n.firstName());
			s.setLastName(n.lastName());
			s.setRole(n.role());
			s.setUnit(n.unit());
			s.setIv(Base64.getEncoder().encodeToString(iv));
			s.setEmail(encryptService.encrypt(n.email(), iv));
			s.setEmailHash(encryptService.hash(n.email()));
			s.setPhoneNumber(encryptService.encrypt(n.phoneNumber(), iv));
			s.setPassword(passwordEncoder.encode(n.password()));
			return repository.save(s);
		}
		catch (IllegalArgumentException e) {
			throw e;
		}
		catch (Exception e) {
			throw new IllegalStateException("Could not save staff member", e);
		}
	}

}
