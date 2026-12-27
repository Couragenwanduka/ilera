package com.hospitalManagement.demo.doctors;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import com.hospitalManagement.demo.utils.EmailSender;
import com.hospitalManagement.demo.security.CurrentUserService;
import com.hospitalManagement.demo.security.Role;


@RestController
@RequestMapping("/api/doctor")
public class DoctorController {
    private final DoctorService service ;

    @Autowired
    private final EmailSender emailSender;

    private final CurrentUserService currentUser;

    public DoctorController(DoctorService service, EmailSender emailSender, CurrentUserService currentUser){
        this.service = service;
        this.emailSender = emailSender;
        this.currentUser = currentUser;
    }

    // Only an admin sees a doctor's full record; everyone else gets the short card.
    @GetMapping
    public ResponseEntity<Page<?>> getAllDoctor(Pageable pageable){
       Page<Doctor> doctors = service.getAllDoctors(pageable);
       return ResponseEntity.ok(isAdmin() ? doctors : doctors.map(DoctorCard::of));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getDoctorById(@PathVariable UUID id){
        Doctor doctor = service.getDoctorById(id);
        return ResponseEntity.ok(isAdmin() ? doctor : DoctorCard.of(doctor));
    }

    private boolean isAdmin() {
        return currentUser.signedIn().getRole() == Role.ADMIN;
    }

   @PostMapping
    public ResponseEntity<Doctor> createDoctor(@RequestBody @Valid DoctorDTO doctorDTO) {
        String plainEmail = doctorDTO.getEmail();

        Doctor createdDoctor = service.createDoctor(doctorDTO);

        // Never put a password in an email: inboxes are not a safe place for it. Doctors sign in
        // on a ward computer with their staff ID and a PIN they choose with the admin's setup code.
        String message = "Dear Dr " + createdDoctor.getFirstName() + " " + createdDoctor.getLastName() + ",\n\n"
                + "Your staff account has been created.\n\n"
                + "The admin will give you your staff ID and a one-time setup code in person. "
                + "Use them on the staff sign-in page to choose your own 6-digit PIN. "
                + "The code works once and runs out after 72 hours.\n\n"
                + "If you did not expect this email, tell the hospital admin.\n\n"
                + "Hospital Team";

        emailSender.sendEmail(plainEmail, "Your staff account has been created", message);

        return ResponseEntity.status(HttpStatus.CREATED).body(createdDoctor);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<Doctor> updateDoctor(@PathVariable UUID id, @RequestBody DoctorDTO doctor){
        try{
            Doctor updatedDoctor = service.updateDoctor(id, doctor);
            return  ResponseEntity.ok(updatedDoctor);

        }catch(Exception e){
             return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Doctor> deleteDoctor(@PathVariable UUID id){
        service.deleteDoctor(id);
        return ResponseEntity.noContent().build(); 
    }


}
