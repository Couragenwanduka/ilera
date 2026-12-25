package com.hospitalManagement.demo.staff;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.hospitalManagement.demo.security.Role;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A nurse, pharmacist or ambulance crew member. Email and phone are stored encrypted. */
@Entity
@Table(name = "staff")
@Getter
@Setter
@NoArgsConstructor
public class Staff {

	@Id
	@GeneratedValue
	@Column(columnDefinition = "uuid", updatable = false, nullable = false)
	private UUID id;

	/** The number on their badge, e.g. ENU-0233. */
	@Column(nullable = false, unique = true, length = 20)
	private String staffNumber;

	@Column(nullable = false)
	private String firstName;

	@Column(nullable = false)
	private String lastName;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Role role;

	@Column(nullable = false)
	private String unit;

	@Column(nullable = false)
	private String email;

	@JsonIgnore
	@Column(nullable = false, unique = true)
	private String emailHash;

	@Column(nullable = false)
	private String phoneNumber;

	@JsonIgnore
	@Column(nullable = false)
	private String iv;

	@JsonIgnore
	@Column(nullable = false)
	private String password;

	@Column(nullable = false)
	private boolean active = true;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private OffsetDateTime createdAt;

}
