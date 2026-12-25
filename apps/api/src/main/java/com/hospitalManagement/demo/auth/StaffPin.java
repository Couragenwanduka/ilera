package com.hospitalManagement.demo.auth;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.hospitalManagement.demo.security.Role;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A staff number and the hashed 6-digit PIN that signs it in on a ward computer. */
@Entity
@Table(name = "staff_pin")
@Getter
@Setter
@NoArgsConstructor
public class StaffPin {

	@Id
	@Column(length = 20)
	private String staffNumber;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Role accountRole;

	@Column(nullable = false)
	private UUID accountId;

	@Column(nullable = false, length = 100)
	private String pinHash;

	@Column(nullable = false)
	private int failedAttempts;

	private OffsetDateTime lockedUntil;

	@Column(nullable = false)
	private OffsetDateTime changedAt;

}
