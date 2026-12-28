package com.hospitalManagement.demo.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

	private final JwtFilter jwtFilter;

	public SecurityConfig(JwtFilter jwtFilter) {
		this.jwtFilter = jwtFilter;
	}

	@Bean
	public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
		http.csrf(csrf -> csrf.disable())
			.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.authorizeHttpRequests(auth -> auth
				// Public
				.requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/staff-login", "/api/auth/staff-setup",
						"/api/auth/sign-up", "/api/auth/password-reset", "/api/auth/password-reset/confirm")
				.permitAll()
				.requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/api-docs/**")
				.permitAll()
				// A partner's link to say who they are bringing in: no sign-in, the code
				// in the link is the key.
				.requestMatchers("/api/partner-link/**")
				.permitAll()
				.requestMatchers("/api/auth/me")
				.authenticated()

				.requestMatchers("/api/admin/**")
				.hasRole("ADMIN")

				// Anyone signed in can read the department and doctor lists; only admins
				// change them.
				.requestMatchers(HttpMethod.GET, "/api/department/**", "/api/doctor/**")
				.authenticated()
				.requestMatchers("/api/department/**", "/api/doctor/**")
				.hasRole("ADMIN")

				// Listing every patient, and deleting, is for admins only.
				.requestMatchers(HttpMethod.GET, "/api/patients")
				.hasRole("ADMIN")
				.requestMatchers(HttpMethod.DELETE, "/api/patients/**")
				.hasRole("ADMIN")
				// Doctors and nurses can read a record and its consents. The controllers
				// also
				// check that a patient only opens their own
				// (CurrentUserService.requireAccessToPatient).
				// What the doctor wrote for the patient: the patient and the care team,
				// not the admin.
				.requestMatchers(HttpMethod.GET, "/api/patients/*/visit-notes")
				.hasAnyRole("PATIENT", "DOCTOR", "NURSE")
				.requestMatchers(HttpMethod.GET, "/api/patients/*", "/api/patients/*/consents",
						"/api/patients/*/results")
				.hasAnyRole("PATIENT", "ADMIN", "DOCTOR", "NURSE")
				.requestMatchers("/api/patients/**")
				.hasAnyRole("PATIENT", "ADMIN")

				// Appointments. The controller also checks a patient only touches their
				// own.
				.requestMatchers(HttpMethod.GET, "/api/appointments/doctor/*/booked")
				.authenticated()
				.requestMatchers(HttpMethod.GET, "/api/appointments/doctor/**")
				.hasAnyRole("DOCTOR", "ADMIN")
				.requestMatchers(HttpMethod.POST, "/api/appointments")
				.hasAnyRole("PATIENT", "ADMIN")
				.requestMatchers(HttpMethod.PATCH, "/api/appointments/*/confirm", "/api/appointments/*/complete")
				.hasAnyRole("DOCTOR", "ADMIN")
				.requestMatchers(HttpMethod.PATCH, "/api/appointments/*/cancel")
				.hasAnyRole("PATIENT", "DOCTOR", "ADMIN")
				.requestMatchers(HttpMethod.GET, "/api/appointments/**")
				.hasAnyRole("PATIENT", "DOCTOR", "ADMIN")

				// The clinic floor: check-in, the queue, vitals and the doctor's day.
				.requestMatchers("/api/visits/**")
				.hasAnyRole("NURSE", "DOCTOR", "ADMIN")
				.requestMatchers(HttpMethod.GET, "/api/patient-search")
				.hasAnyRole("NURSE", "DOCTOR", "ADMIN")

				// The patient record, referrals between clinics, and the doctor's week.
				.requestMatchers("/api/records/**")
				.hasAnyRole("DOCTOR", "NURSE")
				.requestMatchers("/api/referrals/**", "/api/schedule/**")
				.hasRole("DOCTOR")
				.requestMatchers("/api/restock/**")
				.hasAnyRole("PHARMACIST", "ADMIN")
				.requestMatchers("/api/ward-meds/**", "/api/tasks/**", "/api/nurse/**")
				.hasAnyRole("DOCTOR", "NURSE")
				.requestMatchers("/api/er/**", "/api/pages/**")
				.hasAnyRole("DOCTOR", "NURSE", "ADMIN")
				.requestMatchers("/api/deaths/**")
				.hasAnyRole("DOCTOR", "NURSE", "ADMIN")
				.requestMatchers("/api/colleagues")
				.hasAnyRole("DOCTOR", "NURSE", "ADMIN")
				.requestMatchers("/api/me/**")
				.hasRole("PATIENT")

				// Lab tests and results. The controller narrows each action to the role
				// that does it.
				.requestMatchers("/api/lab/**", "/api/orders/**", "/api/results/**")
				.hasAnyRole("DOCTOR", "NURSE", "LAB", "ADMIN")

				// Medicines and prescriptions. The controller narrows each action to its
				// role.
				.requestMatchers("/api/medicines/**", "/api/prescriptions/**", "/api/pharmacy/**")
				.hasAnyRole("DOCTOR", "NURSE", "PHARMACIST", "ADMIN")

				// Ops forecasts. The controller narrows each one to the people who plan
				// with it.
				.requestMatchers("/api/forecasts/**")
				.hasAnyRole("NURSE", "DOCTOR", "PHARMACIST", "ADMIN")

				// The ward cupboards: the pharmacy fills them. The controller narrows
				// each action.
				.requestMatchers("/api/wards/*/cupboard", "/api/wards/*/cupboard/**")
				.hasAnyRole("DOCTOR", "NURSE", "PHARMACIST")
				// The ward list (bed counts only, no patients), so the pharmacy can pick
				// a ward.
				.requestMatchers(HttpMethod.GET, "/api/wards")
				.hasAnyRole("DOCTOR", "NURSE", "ADMIN", "PHARMACIST")

				// Wards, beds and theatre. The controllers narrow each action to its
				// role.
				.requestMatchers("/api/wards/**", "/api/beds/**", "/api/admissions/**", "/api/theatres/**",
						"/api/surgeries/**")
				.hasAnyRole("DOCTOR", "NURSE", "ADMIN")

				// Ambulances: the control room, the crew phone and the patient's request.
				// The
				// controller narrows each action to its role.
				.requestMatchers("/api/ambulance/**")
				.hasAnyRole("PATIENT", "NURSE", "DOCTOR", "ADMIN", "CREW")
				.requestMatchers("/api/crew/**")
				.hasRole("CREW")
				// Messages and calls: the services check who may talk to whom. Admins do
				// not use them.
				.requestMatchers("/api/messages/**", "/api/calls/**")
				.hasAnyRole("PATIENT", "DOCTOR", "NURSE", "PHARMACIST", "CREW", "LAB")
				.requestMatchers("/api/online-visits/**")
				.hasAnyRole("PATIENT", "DOCTOR")

				// Bills and payments. Paystack's webhook proves itself with a signature,
				// not a token.
				.requestMatchers(HttpMethod.POST, "/api/billing/paystack/webhook")
				.permitAll()
				.requestMatchers("/api/billing/**")
				.hasAnyRole("PATIENT", "DOCTOR", "NURSE", "PHARMACIST", "ADMIN")

				// Dictated notes go to the model service on our own server and are not
				// kept.
				.requestMatchers("/api/dictation")
				.hasAnyRole("DOCTOR", "NURSE")

				.anyRequest()
				.authenticated())
			.addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
		return http.build();
	}

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
		return config.getAuthenticationManager();
	}

}
