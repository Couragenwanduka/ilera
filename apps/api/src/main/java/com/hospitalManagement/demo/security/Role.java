package com.hospitalManagement.demo.security;

/** Everyone who can sign in. Spring Security sees each as ROLE_<name>. */
public enum Role {

	PATIENT, DOCTOR, NURSE, PHARMACIST, CREW, LAB, ADMIN;

	public String authority() {
		return "ROLE_" + name();
	}

	/** Staff who look after patients and may read a patient's record. */
	public boolean isClinical() {
		return this == DOCTOR || this == NURSE;
	}

}
