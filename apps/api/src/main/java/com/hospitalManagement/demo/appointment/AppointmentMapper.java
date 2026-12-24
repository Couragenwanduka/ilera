package com.hospitalManagement.demo.appointment;

public class AppointmentMapper {

    public static AppointmentDTO toDTO(Appointment appointment) {
        AppointmentDTO dto = new AppointmentDTO();
        dto.setId(appointment.getId());
        dto.setPatientId(appointment.getPatient().getId());
        dto.setDoctorId(appointment.getDoctor().getId());
        dto.setPatientName(
                appointment.getPatient().getFirstName() + " " +
                        appointment.getPatient().getLastName()
        );
        dto.setDoctorName(
                appointment.getDoctor().getFirstName() + " " +
                        appointment.getDoctor().getLastName()
        );
        dto.setDoctorSpecialization(appointment.getDoctor().getSpecialization());
        dto.setAppointmentDate(appointment.getAppointmentDate());
        dto.setAppointmentTime(appointment.getAppointmentTime());
        dto.setReason(appointment.getReason());
        dto.setMeetingLink(appointment.getMeetingLink());
        dto.setStatus(appointment.getStatus());
        dto.setCreatedAt(appointment.getCreatedAt());
        return dto;
    }
}
