package com.hospitalManagement.demo.config;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import com.hospitalManagement.demo.departments.DepartmentDTO;
import com.hospitalManagement.demo.departments.DepartmentRepository;
import com.hospitalManagement.demo.departments.DepartmentService;
import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.staff.StaffRepository;
import com.hospitalManagement.demo.staff.StaffService;
import com.hospitalManagement.demo.utils.EncryptService;

/**
 * Made-up test data for local runs: departments, doctors and one patient. Runs only with
 * the "dev" profile (pnpm dev:api) and only adds what is missing, so it is safe to run
 * again. Every account uses the password below.
 */
@Component
@Profile("dev")
public class DevSeed implements CommandLineRunner {

	static final String PASSWORD = "demo-1234";

	static final String PATIENT_EMAIL = "chiamaka@demo.ilera.ng";

	private final DepartmentService departmentService;

	private final DepartmentRepository departmentRepository;

	private final DoctorService doctorService;

	private final DoctorRepository doctorRepository;

	private final PatientService patientService;

	private final PatientRepository patientRepository;

	private final EncryptService encryptService;

	private final StaffService staffService;

	private final StaffRepository staffRepository;

	public DevSeed(DepartmentService departmentService, DepartmentRepository departmentRepository,
			DoctorService doctorService, DoctorRepository doctorRepository, PatientService patientService,
			PatientRepository patientRepository, EncryptService encryptService, StaffService staffService,
			StaffRepository staffRepository) {
		this.staffService = staffService;
		this.staffRepository = staffRepository;
		this.departmentService = departmentService;
		this.departmentRepository = departmentRepository;
		this.doctorService = doctorService;
		this.doctorRepository = doctorRepository;
		this.patientService = patientService;
		this.patientRepository = patientRepository;
		this.encryptService = encryptService;
	}

	private record Dept(String name, String code, String location, String head, String description) {
	}

	private record Doc(String first, String last, String dept, String specialization, String start, String end) {
	}

	private static final List<Dept> DEPARTMENTS = List.of(
			new Dept("General doctor", "GEN", "Ground floor", "Dr Emeka Nwosu",
					"Fever, pain, a check-up, or when you are not sure."),
			new Dept("Heart", "CARD", "Room 3B", "Dr Adaeze Okafor", "Chest pain, high blood pressure, heart checks."),
			new Dept("Children", "PAED", "Room 1A", "Dr Funmi Bello", "Babies and children up to 16."),
			new Dept("Women's health", "OBGY", "Room 2C", "Dr Ngozi Obi", "Pregnancy, periods and family planning."),
			new Dept("Eyes", "OPHT", "Room 4A", "Dr Ibrahim Musa", "Eye tests, glasses and eye pain."),
			new Dept("Teeth", "DENT", "Room 4D", "Dr Halima Yusuf", "Toothache, cleaning and fillings."));

	private static final List<Doc> DOCTORS = List.of(
			new Doc("Emeka", "Nwosu", "General doctor", "Family medicine", "08:00", "13:00"),
			new Doc("Bola", "Adeyemi", "General doctor", "Family medicine", "12:00", "16:00"),
			new Doc("Adaeze", "Okafor", "Heart", "Cardiology", "09:00", "15:30"),
			new Doc("Nnamdi", "Ude", "Heart", "Cardiology", "10:00", "14:00"),
			new Doc("Funmi", "Bello", "Children", "Paediatrics", "08:30", "14:00"),
			new Doc("Ngozi", "Obi", "Women's health", "Obstetrics", "09:00", "13:00"),
			new Doc("Ibrahim", "Musa", "Eyes", "Ophthalmology", "09:00", "12:00"),
			new Doc("Halima", "Yusuf", "Teeth", "Dentistry", "10:00", "15:00"));

	/** The same made-up people the staff app shows in demo mode. */
	private static final List<StaffService.NewStaff> STAFF = List.of(
			new StaffService.NewStaff("ENU-0233", "Funke", "Ade", Role.NURSE, "Heart clinic", "funke.ade@demo.ilera.ng",
					"08000003001", PASSWORD),
			new StaffService.NewStaff("ENU-0318", "Sani", "Garba", Role.PHARMACIST, "Pharmacy",
					"sani.garba@demo.ilera.ng", "08000003002", PASSWORD),
			new StaffService.NewStaff("ENU-0527", "Chidi", "Eze", Role.CREW, "Ambulance crew · AMB-2",
					"chidi.eze@demo.ilera.ng", "08000003003", PASSWORD));

	@Override
	public void run(String... args) throws Exception {
		for (StaffService.NewStaff st : STAFF) {
			if (!staffRepository.existsByEmailHash(encryptService.hash(st.email()))) {
				staffService.create(st);
			}
		}

		if (departmentRepository.count() == 0) {
			for (Dept d : DEPARTMENTS) {
				departmentService.createDepartment(new DepartmentDTO(null, d.name(), d.code(), d.location(), d.head(),
						"08000002233", d.code().toLowerCase() + "@demo.ilera.ng", d.description()));
			}
		}

		int n = 0;
		for (Doc d : DOCTORS) {
			n++;
			String email = d.first().toLowerCase() + "." + d.last().toLowerCase() + "@demo.ilera.ng";
			if (doctorRepository.existsByEmailHash(encryptService.hash(email))) {
				continue;
			}
			DoctorDTO dto = new DoctorDTO();
			dto.setFirstName(d.first());
			dto.setLastName(d.last());
			dto.setEmail(email);
			dto.setPhoneNumber("0800000" + String.format("%04d", n));
			dto.setAddress("Obioma Specialist Hospital, Enugu");
			dto.setGender("Other");
			dto.setDateOfBirth(LocalDate.of(1980, 1, 1));
			dto.setPassword(PASSWORD);
			dto.setSpecialization(d.specialization());
			dto.setLicenseNumber("DEMO-MDCN-" + n);
			dto.setDepartment(d.dept());
			dto.setQualifications("MBBS");
			dto.setGraduationYear(LocalDate.of(2005, 1, 1));
			dto.setJoiningDate(LocalDate.of(2020, 1, 1));
			dto.setStartTime(LocalTime.parse(d.start()));
			dto.setEndTime(LocalTime.parse(d.end()));
			dto.setIsAvailable(true);
			doctorService.createDoctor(dto);
		}

		if (!patientRepository.existsByEmailHash(patientService.hashEmail(PATIENT_EMAIL))) {
			PatientDTO p = new PatientDTO();
			p.setFirstName("Chiamaka");
			p.setLastName("Eze");
			p.setEmail(PATIENT_EMAIL);
			p.setPassword(PASSWORD);
			p.setPhoneNumber("08000001234");
			p.setAddress("12 Demo Close, Enugu");
			p.setDateOfBirth(LocalDate.of(1994, 5, 12));
			p.setGender(Patient.Gender.FEMALE);
			p.setEmergencyContactName("Ifeanyi Eze");
			p.setEmergencyContactPhone("08000005678");
			p.setEmergencyContactRelationship("Brother");
			patientService.createPatient(p);
		}
		System.out.println("Dev seed ready. Patient " + PATIENT_EMAIL + ", password " + PASSWORD);
	}

}
