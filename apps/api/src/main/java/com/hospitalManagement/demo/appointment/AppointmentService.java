package com.hospitalManagement.demo.appointment;

import java.util.List;

import java.time.LocalDate;


import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.utils.EmailSender;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AppointmentService {
    private  final DoctorRepository doctorRepository;
    private  final PatientRepository patientRepository;
    private  final AppointmentRepository appointmentRepository;
    private EmailSender emailSender;

    public AppointmentService(EmailSender emailSender, DoctorRepository doctorRepository,
                               PatientRepository patientRepository, AppointmentRepository appointmentRepository){

        this.emailSender = emailSender;
        this.doctorRepository = doctorRepository;
        this.patientRepository = patientRepository;
        this.appointmentRepository = appointmentRepository;
    }

    public  AppointmentDTO createAppointment(AppointmentDTO dto) {
        Doctor doctor = doctorRepository.findById(dto.getDoctorId()).orElseThrow(() -> new RuntimeException("Doctor not found"));

        Patient patient = patientRepository.findById((dto.getPatientId())).orElseThrow(() -> new RuntimeException("Patient not found"));

        boolean conflict = appointmentRepository.existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNot(dto.getDoctorId(),
                dto.getAppointmentDate(), dto.getAppointmentTime(), AppointmentStatus.CANCELLED);
        if (conflict) {
            throw new IllegalArgumentException(
                    "Doctor already has an appointment at this time");
        }

        if (dto.getAppointmentTime().isBefore(doctor.getStartTime()) || !dto.getAppointmentTime().isBefore(doctor.getEndTime())) {
            throw new IllegalArgumentException("Appointment time is outside doctor working hours " +
                    doctor.getStartTime() + " - " + doctor.getEndTime());
        }
        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(dto.getAppointmentDate());
        appointment.setAppointmentTime(dto.getAppointmentTime());
        appointment.setReason(dto.getReason());
        appointment.setStatus(AppointmentStatus.PENDING);

        Appointment saved = appointmentRepository.save(appointment);

        // Notify doctor via email
        emailSender.sendEmail(
                doctor.getEmail(),
                "New Appointment Request",
                "Dear Dr. " + doctor.getLastName() + ",\n\n" +
                        "You have a new appointment request.\n\n" +
                        "Patient : " + patient.getFirstName() + " " + patient.getLastName() + "\n" +
                        "Date    : " + dto.getAppointmentDate() + "\n" +
                        "Time    : " + dto.getAppointmentTime() + "\n" +
                        "Reason  : " + dto.getReason() + "\n\n" +
                        "Please log in to confirm or cancel the appointment.\n\n" +
                        "Hospital Management System"
        );

        return AppointmentMapper.toDTO(saved);
    }

    public  AppointmentDTO confirmApppointment (UUID id) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No appointment found"));
        if(appointment.getStatus() != AppointmentStatus.PENDING){
            throw new IllegalArgumentException(
                    "Only pending appointments can be confirmed");
        }

        appointment.setStatus(AppointmentStatus.CONFIRMED);
        // Generate a placeholder meeting link
        // Replace with Google Meet API when ready
        String meetingLink = "https://meet.google.com/" +
                UUID.randomUUID().toString().substring(0, 8);
        appointment.setMeetingLink(meetingLink);

        Appointment saved = appointmentRepository.save(appointment);

        // Notify patient with meeting link
        emailSender.sendEmail(
                appointment.getPatient().getEmail(),
                "Appointment Confirmed",
                "Dear " + appointment.getPatient().getFirstName() + ",\n\n" +
                        "Your appointment has been confirmed.\n\n" +
                        "Doctor  : Dr. " + appointment.getDoctor().getFirstName() +
                        " " + appointment.getDoctor().getLastName() + "\n" +
                        "Date    : " + appointment.getAppointmentDate() + "\n" +
                        "Time    : " + appointment.getAppointmentTime() + "\n" +
                        "Meeting : " + meetingLink + "\n\n" +
                        "Please join the meeting on time.\n\n" +
                        "Hospital Management System"
        );

        return AppointmentMapper.toDTO(saved);

    }

    public AppointmentDTO cancelAppointment(UUID id){
        Appointment appointment = appointmentRepository.findById(id).
                orElseThrow(() -> new RuntimeException(("Appointment not found")));

        if(appointment.getStatus() == AppointmentStatus.COMPLETED){
            throw new IllegalArgumentException("Cannot cancel a completed appointment");
        }

        appointment.setStatus(AppointmentStatus.CANCELLED);
        Appointment savedAppointment = appointmentRepository.save(appointment);

        emailSender.sendEmail(
                appointment.getPatient().getEmail(),
                "Appointment Cancelled",
                "Dear " + appointment.getPatient().getFirstName() + ",\n\n" +
                        "Your appointment on " + appointment.getAppointmentDate() +
                        " at " + appointment.getAppointmentTime() +
                        " has been cancelled.\n\n" +
                        "Please book a new appointment at your convenience.\n\n" +
                        "Hospital Management System"
        );

        return AppointmentMapper.toDTO(savedAppointment);
    }

    public AppointmentDTO completeAppointment(UUID id) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        if(appointment.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new IllegalArgumentException("Cannot complete this appointment");
        }

        appointment.setStatus(AppointmentStatus.COMPLETED);
        return  AppointmentMapper.toDTO(appointmentRepository.save(appointment));
    }

    public AppointmentDTO getAppointmentById(UUID id) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        return  AppointmentMapper.toDTO(appointment);
    }

    public List<BookedSlot> getBookedSlots(UUID doctorId, LocalDate from, LocalDate to) {
        return appointmentRepository
                .findByDoctorIdAndAppointmentDateBetweenAndStatusNot(doctorId, from, to, AppointmentStatus.CANCELLED)
                .stream()
                .map(a -> new BookedSlot(a.getAppointmentDate(), a.getAppointmentTime()))
                .toList();
    }

    public Page<AppointmentDTO> getPatientsAppointments (UUID patientId, Pageable pageable){
        return  appointmentRepository.findByPatientId(patientId, pageable).map(AppointmentMapper :: toDTO);
    }

    public  Page<AppointmentDTO> getDoctorsAppointment (UUID doctorsID, Pageable pageable){
        return  appointmentRepository.findByDoctorId(doctorsID, pageable).map(AppointmentMapper :: toDTO);
    }



    }
