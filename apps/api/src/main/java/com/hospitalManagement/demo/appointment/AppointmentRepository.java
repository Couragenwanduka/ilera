package com.hospitalManagement.demo.appointment;

import org.springframework.data.domain.Page;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.domain.Pageable;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

    Page<Appointment> findByPatientId(UUID patientId, Pageable pageable);

    Page<Appointment> findByDoctorId(UUID doctorId, Pageable pageable);

    boolean existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNot(UUID doctorId, LocalDate date, LocalTime time, AppointmentStatus status);

    List<Appointment> findByDoctorIdAndAppointmentDateBetweenAndStatusNot(UUID doctorId, LocalDate from, LocalDate to, AppointmentStatus status);

    /** Everyone booked on one day, for the front desk and the doctor's day. */
    List<Appointment> findByAppointmentDateAndStatusNotOrderByAppointmentTime(LocalDate date, AppointmentStatus status);

    Page<Appointment> findByPatientIdAndStatus(UUID id , AppointmentStatus status, Pageable pageable);

    Page<Appointment> findByDoctorIdAndStatus(UUID id , AppointmentStatus status, Pageable pageable);
 }
