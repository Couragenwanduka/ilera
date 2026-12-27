package com.hospitalManagement.demo.patients;

import java.time.LocalDate;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;


@Entity
@Table(name = "patients")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class Patient {
    public enum Gender {
        MALE, FEMALE, OTHER, UNKNOWN
    }
    
    @Id
    @GeneratedValue
    @Column(columnDefinition = "uuid", updatable = false, nullable = false)
    private UUID id;

    @Column(nullable = false)
    private String firstName;

    @Column(nullable = false)
    private String lastName;
    
    @Column(unique = true)
    private String email;

    @JsonIgnore
    @Column()
    private String password;

    @Column
    private String phoneNumber;

    @Column()
    private String address;

    @Column()
    private LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Gender gender;

    @Column()
    private String emergencyContactName;

    @Column()
    private String emergencyContactPhone;

    @Column()
    private String emergencyContactRelationship;

   @Column(name = "created_at", nullable = false, updatable = false)
    @CreationTimestamp
    private LocalDate createdAt ;

    /** PT-00001 and so on. The database gives it out; it never changes. */
    @org.hibernate.annotations.Generated(event = org.hibernate.generator.EventType.INSERT)
    @Column(insertable = false, updatable = false)
    private String hospitalNumber;

    /** Set when a doctor signs a death record. The record is then read only. */
    @JsonIgnore
    @Column(insertable = false, updatable = false)
    private java.time.OffsetDateTime diedAt;

    @JsonIgnore
    @Column(nullable = false)
    private String iv;

    @JsonIgnore
    @Column(unique = true)
    private String emailHash;

    /** Age in whole years, or null when the birthday is not known (some walk-ins). */
    public Integer getAge() {
        return dateOfBirth == null ? null : java.time.Period.between(dateOfBirth, LocalDate.now()).getYears();
    }

}
