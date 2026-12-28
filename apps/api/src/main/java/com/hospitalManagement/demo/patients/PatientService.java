package com.hospitalManagement.demo.patients;


import java.util.Base64;
import java.util.UUID;



import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.utils.EncryptService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;



@Service
public class PatientService {
    private final PatientRepository repository;
    private  final EncryptService encryptService;
   

    public PatientService(PatientRepository repository, EncryptService encryptService) throws Exception {
        this.repository = repository;
        this.encryptService = encryptService;
    }
    
    public Page<Patient> getAllPatients(Pageable pageable) {
        Page<Patient> patients = repository.findAll(pageable);
        patients.forEach(this::decryptSensitiveFields);
        return patients;
    }

    public  Patient getPatientById(UUID id){
        Patient patient = repository.findById(id).orElseThrow(() -> new PatientNotFoundException(id));
        decryptSensitiveFields(patient);
        return patient;
    }

    public Patient createPatient(PatientDTO patientDTO) {
        Patient patient = mapDtoEntity(patientDTO);

        String emailHash = hashEmail(patient.getEmail());
        patient.setEmailHash(emailHash);
        encryptSensitiveFields(patient);
        return repository.save(patient);
    }

    public String hashEmail(String email) {
    try {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hashBytes = digest.digest(email.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashBytes); // store as string
    } catch (NoSuchAlgorithmException e) {
        throw new RuntimeException("Error hashing email", e);
    }
}

    public Patient updatePatient(UUID id, Patient updatedPatient) throws Exception {
        Patient existingPatient = repository.findById(id)
                .orElseThrow(() -> new PatientNotFoundException(id));

        existingPatient.setFirstName(updatedPatient.getFirstName());
        existingPatient.setLastName(updatedPatient.getLastName());

        existingPatient.setEmail(updatedPatient.getEmail());
        existingPatient.setPhoneNumber(updatedPatient.getPhoneNumber());
        existingPatient.setAddress(updatedPatient.getAddress());
        existingPatient.setDateOfBirth(updatedPatient.getDateOfBirth());
        existingPatient.setGender(updatedPatient.getGender());
        existingPatient.setEmergencyContactName(updatedPatient.getEmergencyContactName());
        existingPatient.setEmergencyContactPhone(updatedPatient.getEmergencyContactPhone());
        existingPatient.setEmergencyContactRelationship(updatedPatient.getEmergencyContactRelationship());

        encryptSensitiveFields(existingPatient);

        return repository.save(existingPatient);
    }


    public void deletePatient(UUID id) {
        repository.deleteById(id);
    }

    public void  deleteAllPatients() {
        repository.deleteAll();
    }
    
    private  Patient mapDtoEntity(PatientDTO dto) {
        if (dto.getPassword() == null || dto.getPassword().isBlank()) {
        throw new IllegalArgumentException("Password is required");
    }
        Patient patient = new Patient();
        patient.setFirstName(dto.getFirstName());
        patient.setLastName(dto.getLastName());
        patient.setEmail(dto.getEmail());
        patient.setPhoneNumber(dto.getPhoneNumber());
        patient.setAddress(dto.getAddress());
        patient.setDateOfBirth(dto.getDateOfBirth());
        patient.setGender(dto.getGender());
        patient.setEmergencyContactName(dto.getEmergencyContactName());
        patient.setEmergencyContactPhone(dto.getEmergencyContactPhone());
        patient.setEmergencyContactRelationship(dto.getEmergencyContactRelationship());
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        patient.setPassword(encoder.encode(dto.getPassword()));
        return patient;
    }

     private void encryptSensitiveFields(Patient patient) {
    try {
        byte[] ivBytes = encryptService.generateIV();
        String ivBase64 = Base64.getEncoder().encodeToString(ivBytes);
        patient.setIv(ivBase64);

        patient.setEmail(encryptOrNull(patient.getEmail(), ivBytes));
        patient.setPhoneNumber(encryptOrNull(patient.getPhoneNumber(), ivBytes));
        patient.setAddress(encryptOrNull(patient.getAddress(), ivBytes));
        patient.setEmergencyContactName(encryptOrNull(patient.getEmergencyContactName(), ivBytes));
        patient.setEmergencyContactPhone(encryptOrNull(patient.getEmergencyContactPhone(), ivBytes));
        patient.setEmergencyContactRelationship(encryptOrNull(patient.getEmergencyContactRelationship(), ivBytes));

    } catch (Exception e) {
        throw new RuntimeException("Error encrypting patient data", e);
    }
}

 private void decryptSensitiveFields(Patient patient) {
    try {
        byte[] ivBytes = Base64.getDecoder().decode(patient.getIv());

        patient.setEmail(decryptOrNull(patient.getEmail(), ivBytes));
        patient.setPhoneNumber(decryptOrNull(patient.getPhoneNumber(), ivBytes));
        patient.setAddress(decryptOrNull(patient.getAddress(), ivBytes));
        patient.setEmergencyContactName(decryptOrNull(patient.getEmergencyContactName(), ivBytes));
        patient.setEmergencyContactPhone(decryptOrNull(patient.getEmergencyContactPhone(), ivBytes));
        patient.setEmergencyContactRelationship(decryptOrNull(patient.getEmergencyContactRelationship(), ivBytes));

    } catch (Exception e) {
        throw new RuntimeException("Error decrypting patient data", e);
    }
}


    private String encryptOrNull(String value, byte[] iv) throws Exception {
        return value == null ? null : encryptService.encrypt(value, iv);
    }

    private String decryptOrNull(String value, byte[] iv) throws Exception {
        return value == null ? null : encryptService.decrypt(value, iv);
    }

    /** Read a patient with their contact details decrypted. */
    /**
     * The patient with contact details readable. The entity is first taken out of the
     * persistence context (after saving any pending change), so the plain text can never be
     * written back to the database when a transaction commits.
     */
    public Patient decrypted(Patient patient) {
        if (entityManager != null && entityManager.contains(patient)) {
            if (org.springframework.transaction.support.TransactionSynchronizationManager.isActualTransactionActive()) {
                entityManager.flush();
            }
            entityManager.detach(patient);
        }
        decryptSensitiveFields(patient);
        return patient;
    }

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    /**
     * A walk-in makes their app account on the record the desk already holds. The desk's name
     * and any birthday it has stay; the contact details are the ones typed now.
     */
    @org.springframework.transaction.annotation.Transactional
    public Patient claim(UUID id, PatientDTO d) {
        Patient p = decrypted(repository.findById(id).orElseThrow());
        if (p.getDateOfBirth() != null && !p.getDateOfBirth().equals(d.getDateOfBirth())) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "The date of birth does not match the hospital's record. Ask the desk to check it.");
        }
        p.setEmail(d.getEmail());
        p.setEmailHash(hashEmail(d.getEmail()));
        p.setPassword(new BCryptPasswordEncoder().encode(d.getPassword()));
        p.setPhoneNumber(d.getPhoneNumber());
        p.setAddress(d.getAddress());
        p.setDateOfBirth(d.getDateOfBirth());
        if (p.getGender() == null || p.getGender() == Patient.Gender.UNKNOWN) {
            p.setGender(d.getGender());
        }
        p.setEmergencyContactName(d.getEmergencyContactName());
        p.setEmergencyContactPhone(d.getEmergencyContactPhone());
        p.setEmergencyContactRelationship(d.getEmergencyContactRelationship());
        encryptSensitiveFields(p);
        return repository.saveAndFlush(p);
    }

    /** A walk-in seen before they have an account: a name and, if they have one, a phone number. */
    public Patient createWalkIn(String firstName, String lastName, String phoneNumber) {
        Patient patient = new Patient();
        patient.setFirstName(firstName);
        patient.setLastName(lastName);
        patient.setPhoneNumber(phoneNumber);
        patient.setGender(Patient.Gender.UNKNOWN);
        encryptSensitiveFields(patient);
        return repository.saveAndFlush(patient);
    }
}
