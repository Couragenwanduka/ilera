package com.hospitalManagement.demo.config;

import com.hospitalManagement.demo.billing.Charge;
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
import com.hospitalManagement.demo.admin.AdminDTO;
import com.hospitalManagement.demo.admin.AdminRepository;
import com.hospitalManagement.demo.admin.AdminService;
import com.hospitalManagement.demo.appointment.Appointment;
import com.hospitalManagement.demo.appointment.AppointmentRepository;
import com.hospitalManagement.demo.appointment.AppointmentStatus;
import com.hospitalManagement.demo.auth.StaffPinRepository;
import com.hospitalManagement.demo.lab.LabOrder;
import com.hospitalManagement.demo.lab.LabOrderRepository;
import com.hospitalManagement.demo.lab.LabResult;
import com.hospitalManagement.demo.lab.LabResultRepository;
import com.hospitalManagement.demo.lab.LabResultValue;
import com.hospitalManagement.demo.theatre.Surgery;
import com.hospitalManagement.demo.theatre.SurgeryRepository;
import com.hospitalManagement.demo.theatre.TheatreRepository;
import com.hospitalManagement.demo.wards.Admission;
import com.hospitalManagement.demo.wards.AdmissionRepository;
import com.hospitalManagement.demo.wards.Bed;
import com.hospitalManagement.demo.wards.BedRepository;
import com.hospitalManagement.demo.wards.WardRepository;
import com.hospitalManagement.demo.pharmacy.Medicine;
import com.hospitalManagement.demo.pharmacy.MedicineRepository;
import com.hospitalManagement.demo.pharmacy.Prescription;
import com.hospitalManagement.demo.pharmacy.PrescriptionItem;
import com.hospitalManagement.demo.pharmacy.PrescriptionRepository;
import com.hospitalManagement.demo.auth.StaffPinService;
import com.hospitalManagement.demo.security.Role;
import com.hospitalManagement.demo.visits.PatientAllergy;
import com.hospitalManagement.demo.visits.PatientAllergyRepository;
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

	/** Every staff number below signs in on the staff app with this PIN. */
	static final String STAFF_PIN = "246810";

	private final DepartmentService departmentService;

	private final DepartmentRepository departmentRepository;

	private final DoctorService doctorService;

	private final DoctorRepository doctorRepository;

	private final PatientService patientService;

	private final PatientRepository patientRepository;

	private final EncryptService encryptService;

	private final StaffService staffService;

	private final StaffRepository staffRepository;

	private final AdminService adminService;

	private final AdminRepository adminRepository;

	private final StaffPinService staffPinService;

	private final StaffPinRepository staffPinRepository;

	private final AppointmentRepository appointmentRepository;

	private final PatientAllergyRepository allergyRepository;

	private final java.time.Clock clock;

	private final LabOrderRepository labOrders;

	private final LabResultRepository labResults;

	private final MedicineRepository medicines;

	private final PrescriptionRepository prescriptions;

	private final WardRepository wards;

	private final BedRepository beds;

	private final AdmissionRepository admissions;

	private final TheatreRepository theatres;

	private final SurgeryRepository surgeries;

	private final org.springframework.jdbc.core.JdbcTemplate jdbc;

	private final com.hospitalManagement.demo.messages.MessageService messageService;

	private final com.hospitalManagement.demo.billing.BillingService billing;

	public DevSeed(DepartmentService departmentService, DepartmentRepository departmentRepository,
			DoctorService doctorService, DoctorRepository doctorRepository, PatientService patientService,
			PatientRepository patientRepository, EncryptService encryptService, StaffService staffService,
			StaffRepository staffRepository, AdminService adminService, AdminRepository adminRepository,
			StaffPinService staffPinService, StaffPinRepository staffPinRepository,
			AppointmentRepository appointmentRepository, PatientAllergyRepository allergyRepository,
			java.time.Clock clock, LabOrderRepository labOrders, LabResultRepository labResults,
			MedicineRepository medicines, PrescriptionRepository prescriptions, WardRepository wards,
			BedRepository beds, AdmissionRepository admissions, TheatreRepository theatres, SurgeryRepository surgeries,
			org.springframework.jdbc.core.JdbcTemplate jdbc,
			com.hospitalManagement.demo.messages.MessageService messageService,
			com.hospitalManagement.demo.billing.BillingService billing) {
		this.billing = billing;
		this.wards = wards;
		this.beds = beds;
		this.admissions = admissions;
		this.theatres = theatres;
		this.surgeries = surgeries;
		this.jdbc = jdbc;
		this.messageService = messageService;
		this.medicines = medicines;
		this.prescriptions = prescriptions;
		this.labOrders = labOrders;
		this.labResults = labResults;
		this.adminService = adminService;
		this.adminRepository = adminRepository;
		this.staffPinService = staffPinService;
		this.staffPinRepository = staffPinRepository;
		this.appointmentRepository = appointmentRepository;
		this.allergyRepository = allergyRepository;
		this.clock = clock;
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
			new StaffService.NewStaff("ENU-0321", "Ese", "Okon", Role.PHARMACIST, "Pharmacy", "ese.okon@demo.ilera.ng",
					"08000003005", PASSWORD),
			new StaffService.NewStaff("ENU-0527", "Chidi", "Eze", Role.CREW, "Ambulance crew · AMB-2",
					"chidi.eze@demo.ilera.ng", "08000003003", PASSWORD),
			new StaffService.NewStaff("ENU-0526", "Ike", "Nwafor", Role.CREW, "Ambulance crew · AMB-1",
					"ike.nwafor@demo.ilera.ng", "08000003006", PASSWORD),
			new StaffService.NewStaff("ENU-0610", "Grace", "Obi", Role.LAB, "Lab", "grace.obi@demo.ilera.ng",
					"08000003004", PASSWORD));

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
		seedFloor();
		seedLab();
		seedPharmacy();
		seedWardsAndTheatre();
		seedBilling();
		seedAmbulance();
		seedMessages();
		seedForecastHistory();
		seedTrainingConsent();
		System.out.println("Dev seed ready. Staff app PIN for every staff number: " + STAFF_PIN);
		System.out.println("Dev seed ready. Patient " + PATIENT_EMAIL + ", password " + PASSWORD);
	}

	/**
	 * Staff numbers the staff app's demo uses: Dr Okafor is ENU-0412, Nurse Funke
	 * ENU-0233.
	 */
	private static final java.util.Map<String, String> DOCTOR_NUMBERS = java.util.Map.of("adaeze.okafor", "ENU-0412",
			"nnamdi.ude", "ENU-0415", "emeka.nwosu", "ENU-0401", "bola.adeyemi", "ENU-0402", "funmi.bello", "ENU-0420",
			"ngozi.obi", "ENU-0430", "ibrahim.musa", "ENU-0440", "halima.yusuf", "ENU-0450");

	private record SeedPatient(String first, String last, String email, LocalDate born, Patient.Gender gender) {
	}

	private static final List<SeedPatient> FLOOR_PATIENTS = List.of(
			new SeedPatient("Bola", "Adeyemi", "bola.patient@demo.ilera.ng", LocalDate.of(1997, 3, 2),
					Patient.Gender.MALE),
			new SeedPatient("Ibrahim", "Musa", "ibrahim.patient@demo.ilera.ng", LocalDate.of(1968, 8, 19),
					Patient.Gender.MALE),
			new SeedPatient("Femi", "Ojo", "femi.patient@demo.ilera.ng", LocalDate.of(1985, 11, 7),
					Patient.Gender.MALE),
			new SeedPatient("Danjuma", "Audu", "danjuma.patient@demo.ilera.ng", LocalDate.of(1979, 1, 23),
					Patient.Gender.MALE),
			new SeedPatient("Rukayat", "Sule", "rukayat.patient@demo.ilera.ng", LocalDate.of(1966, 8, 19),
					Patient.Gender.FEMALE),
			new SeedPatient("Tunde", "Bakare", "tunde.patient@demo.ilera.ng", LocalDate.of(1979, 2, 11),
					Patient.Gender.MALE));

	/**
	 * PINs for every staff member, an admin, a few patients and today's bookings. Safe to
	 * run again.
	 */
	private void seedFloor() throws Exception {
		String adminEmail = "toyin.bello@demo.ilera.ng";
		if (!adminRepository.existsByEmailHash(encryptService.hash(adminEmail))) {
			AdminDTO a = new AdminDTO();
			a.setFirstName("Toyin");
			a.setLastName("Bello");
			a.setEmail(adminEmail);
			a.setPhoneNumber("08000003000");
			a.setPassword(PASSWORD);
			adminService.createAdmin(a);
		}
		pin("ENU-0101", Role.ADMIN,
				adminRepository.findByEmailHash(encryptService.hash(adminEmail)).orElseThrow().getId());
		for (var e : DOCTOR_NUMBERS.entrySet()) {
			doctorRepository.findByEmailHash(encryptService.hash(e.getKey() + "@demo.ilera.ng"))
				.ifPresent(d -> pin(e.getValue(), Role.DOCTOR, d.getId()));
		}
		for (StaffService.NewStaff st : STAFF) {
			staffRepository.findByEmailHashAndActiveTrue(encryptService.hash(st.email()))
				.ifPresent(x -> pin(st.staffNumber(), st.role(), x.getId()));
		}

		for (SeedPatient sp : FLOOR_PATIENTS) {
			if (!patientRepository.existsByEmailHash(patientService.hashEmail(sp.email()))) {
				PatientDTO p = new PatientDTO();
				p.setFirstName(sp.first());
				p.setLastName(sp.last());
				p.setEmail(sp.email());
				p.setPassword(PASSWORD);
				p.setPhoneNumber("08000004" + String.format("%03d", FLOOR_PATIENTS.indexOf(sp)));
				p.setAddress("Demo Street, Enugu");
				p.setDateOfBirth(sp.born());
				p.setGender(sp.gender());
				p.setEmergencyContactName("Next Of Kin");
				p.setEmergencyContactPhone("08000004999");
				p.setEmergencyContactRelationship("Family");
				patientService.createPatient(p);
			}
		}
		Patient bola = patientByEmail("bola.patient@demo.ilera.ng");
		if (allergyRepository.findByPatientIdOrderByRecordedAt(bola.getId()).isEmpty()) {
			PatientAllergy a = new PatientAllergy();
			a.setPatientId(bola.getId());
			a.setSubstance("Penicillin");
			a.setReaction("Rash and swelling");
			a.setRecordedBy(bola.getId());
			a.setRecordedAt(java.time.OffsetDateTime.now(clock));
			allergyRepository.save(a);
		}

		// Today's clinic, in Lagos time. Added once per day.
		LocalDate today = LocalDate.now(clock);
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var ude = doctorRepository.findByEmailHash(encryptService.hash("nnamdi.ude@demo.ilera.ng")).orElseThrow();
		boolean seeded = appointmentRepository
			.findByAppointmentDateAndStatusNotOrderByAppointmentTime(today, AppointmentStatus.CANCELLED)
			.stream()
			.anyMatch(a -> a.getDoctor().getId().equals(okafor.getId()));
		if (!seeded) {
			book(patientByEmail(PATIENT_EMAIL), okafor, today, "10:30", "Blood pressure follow-up");
			book(bola, okafor, today, "11:00", "Cough for 2 weeks");
			book(patientByEmail("femi.patient@demo.ilera.ng"), ude, today, "11:15", "Heart check");
			book(patientByEmail("ibrahim.patient@demo.ilera.ng"), okafor, today, "11:30", "Diabetes and heart review");
			book(patientByEmail("danjuma.patient@demo.ilera.ng"), ude, today, "11:45", "Chest pain review");
		}
	}

	/**
	 * Made-up past records so the ops forecasts have something to work from: four weeks
	 * of medicines given out, three months of kept and missed bookings, a few past ward
	 * stays, and bookings for the coming week. Development data only. The dispensing rows
	 * do not change the shelf counts. Added once.
	 */
	/**
	 * Most made-up patients say yes to model training, two say no, so the de-identified
	 * copy has something to hold and something to leave out. Runs once.
	 */
	private void seedTrainingConsent() {
		Integer done = jdbc.queryForObject("SELECT count(*) FROM patient_consent WHERE kind = 'MODEL_TRAINING'",
				Integer.class);
		if (done != null && done > 0) {
			return;
		}
		java.util.List<java.util.UUID> ids = jdbc.queryForList("SELECT id FROM patients ORDER BY email",
				java.util.UUID.class);
		for (int i = 0; i < ids.size(); i++) {
			jdbc.update(
					"INSERT INTO patient_consent (id, patient_id, kind, granted, wording, recorded_by)"
							+ " VALUES (?, ?, 'MODEL_TRAINING', ?, 'dev-v1', ?)",
					java.util.UUID.randomUUID(), ids.get(i), i % 5 != 4, ids.get(i));
		}
	}

	private void seedForecastHistory() throws Exception {
		Integer old = jdbc.queryForObject(
				"SELECT count(*) FROM stock_movement WHERE done_at < now() - interval '20 days'", Integer.class);
		if (old != null && old > 0) {
			return;
		}
		java.time.OffsetDateTime now = java.time.OffsetDateTime.now(clock);
		LocalDate today = LocalDate.now(clock);

		// Stock: spread so some medicines need ordering now, some soon, some are fine.
		int[] lastsDays = { 5, 12, 18, 30, 60, 120 };
		List<java.util.Map<String, Object>> meds = jdbc
			.queryForList("SELECT id, in_stock FROM medicine WHERE in_stock > 0 ORDER BY name, strength LIMIT 6");
		for (int i = 0; i < meds.size(); i++) {
			int inStock = ((Number) meds.get(i).get("in_stock")).intValue();
			double perDay = (double) inStock / lastsDays[i];
			for (int d = 27; d >= 1; d -= 3) {
				int used = (int) Math.max(1, Math.round(perDay * 3 * (0.8 + 0.4 * ((d * 7 + i) % 5) / 4.0)));
				jdbc.update(
						"INSERT INTO stock_movement (medicine_id, change, reason, done_at) VALUES (?, ?, 'DISPENSED', ?)",
						meds.get(i).get("id"), -used, now.minusDays(d));
			}
		}

		// Bookings: three months of history, then next week's.
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var ude = doctorRepository.findByEmailHash(encryptService.hash("nnamdi.ude@demo.ilera.ng")).orElseThrow();
		java.util.UUID desk = jdbc.queryForObject("SELECT id FROM staff WHERE staff_number = 'ENU-0233'",
				java.util.UUID.class);
		record Past(String email, int daysAgo, boolean missed) {
		}
		List<Past> past = new java.util.ArrayList<>();
		String[] kept = { PATIENT_EMAIL, "bola.patient@demo.ilera.ng", "ibrahim.patient@demo.ilera.ng",
				"rukayat.patient@demo.ilera.ng", "tunde.patient@demo.ilera.ng" };
		for (String e : kept) {
			for (int k = 0; k < 4; k++) {
				past.add(new Past(e, 12 + k * 21 + e.length() % 5, false));
			}
		}
		past.add(new Past("femi.patient@demo.ilera.ng", 20, true));
		past.add(new Past("femi.patient@demo.ilera.ng", 48, true));
		past.add(new Past("femi.patient@demo.ilera.ng", 75, false));
		past.add(new Past("danjuma.patient@demo.ilera.ng", 30, true));
		past.add(new Past("danjuma.patient@demo.ilera.ng", 60, false));
		past.add(new Past("danjuma.patient@demo.ilera.ng", 85, false));
		past.add(new Past("ibrahim.patient@demo.ilera.ng", 40, true));
		for (Past x : past) {
			Patient p = patientByEmail(x.email());
			var doc = x.email().startsWith("femi") || x.email().startsWith("danjuma") ? ude : okafor;
			LocalDate day = today.minusDays(x.daysAgo());
			jdbc.update(
					"INSERT INTO appointment (id, appointment_date, appointment_time, reason, status, doctors_id,"
							+ " patient_id, created_at, missed_by, missed_at)"
							+ " VALUES (gen_random_uuid(), ?, '10:00', 'Follow-up', ?, ?, ?, now(), ?, ?)",
					day, x.missed() ? "MISSED" : "COMPLETED", doc.getId(), p.getId(), x.missed() ? desk : null,
					x.missed() ? day.atTime(16, 0).atZone(ClockConfig.LAGOS).toOffsetDateTime() : null);
		}
		book(patientByEmail("femi.patient@demo.ilera.ng"), ude, today.plusDays(1), "09:00", "Heart check results");
		book(patientByEmail("danjuma.patient@demo.ilera.ng"), ude, today.plusDays(2), "10:30", "Chest pain follow-up");
		book(patientByEmail("ibrahim.patient@demo.ilera.ng"), okafor, today.plusDays(3), "11:00", "Diabetes review");
		book(patientByEmail(PATIENT_EMAIL), okafor, today.plusDays(4), "09:30", "Blood pressure check");
		book(patientByEmail("bola.patient@demo.ilera.ng"), okafor, today.plusDays(5), "14:00", "Cough review");

		// Past ward stays, so the bed forecast knows the usual length of stay.
		int[] stayDays = { 3, 4, 4, 5, 6, 7 };
		String[] who = { "bola.patient@demo.ilera.ng", "femi.patient@demo.ilera.ng", "danjuma.patient@demo.ilera.ng",
				"tunde.patient@demo.ilera.ng", "ibrahim.patient@demo.ilera.ng", PATIENT_EMAIL };
		for (int i = 0; i < who.length; i++) {
			java.time.OffsetDateTime in = now.minusDays(15 + i * 8L);
			jdbc.update("INSERT INTO admission (id, patient_id, ward_id, status, reason, requested_by, requested_at,"
					+ " admitted_at, discharged_at, discharge_summary)"
					+ " VALUES (gen_random_uuid(), ?, (SELECT id FROM ward WHERE code = ?), 'DISCHARGED', 'Observation',"
					+ " ?, ?, ?, ?, 'Development data: a past stay for the bed forecast.')",
					patientByEmail(who[i]).getId(), i % 2 == 0 ? "W2" : "W1", okafor.getId(), in, in,
					in.plusDays(stayDays[i]));
		}
	}

	/**
	 * A short thread between Nurse Funke and Dr Okafor, and a question from Chiamaka, so
	 * the messages screens have something in them. Added once.
	 */
	private void seedMessages() throws Exception {
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var funke = staffRepository.findByEmailHashAndActiveTrue(encryptService.hash("funke.ade@demo.ilera.ng"))
			.orElseThrow();
		Patient chiamaka = patientByEmail(PATIENT_EMAIL);
		var team = messageService.with(funke.getId(), okafor.getId());
		if (team.last() != null) {
			return;
		}
		messageService.send(team.id(), funke.getId(),
				"Kelechi is here with chest tightness. Vitals done, ECG on the way. Can you see him before 11:00?");
		messageService.send(team.id(), okafor.getId(), "Yes, send him in after the ECG.");
		var question = messageService.with(chiamaka.getId(), okafor.getId());
		messageService.send(question.id(), chiamaka.getId(),
				"Can I take the blood pressure tablet at night instead of the morning?");
	}

	private void pin(String staffNumber, Role role, java.util.UUID accountId) {
		if (!staffPinRepository.existsById(staffNumber)) {
			staffPinService.setPin(staffNumber, role, accountId, STAFF_PIN);
		}
	}

	private Patient patientByEmail(String email) {
		return patientRepository.findByEmailHash(patientService.hashEmail(email)).orElseThrow();
	}

	private void book(Patient p, com.hospitalManagement.demo.doctors.Doctor d, LocalDate day, String time,
			String reason) {
		Appointment a = new Appointment();
		a.setPatient(p);
		a.setDoctor(d);
		a.setAppointmentDate(day);
		a.setAppointmentTime(LocalTime.parse(time));
		a.setReason(reason);
		a.setStatus(AppointmentStatus.CONFIRMED);
		appointmentRepository.save(a);
	}

	private record Line(String label, String value, String unit, String range, LabResultValue.Flag flag) {
	}

	/**
	 * Lab results for Dr Okafor to review, with earlier readings so the trends have
	 * something to show.
	 */
	private void seedLab() throws Exception {
		Patient chiamaka = patientByEmail(PATIENT_EMAIL);
		if (!labOrders.findByPatientIdOrderByOrderedAtDesc(chiamaka.getId()).isEmpty()) {
			return;
		}
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var lab = staffRepository.findByEmailHashAndActiveTrue(encryptService.hash("grace.obi@demo.ilera.ng"))
			.orElseThrow();
		Patient ibrahim = patientByEmail("ibrahim.patient@demo.ilera.ng");
		Patient bola = patientByEmail("bola.patient@demo.ilera.ng");
		var now = java.time.OffsetDateTime.now(clock);
		var N = LabResultValue.Flag.NORMAL;
		var H = LabResultValue.Flag.HIGH;

		String earlier = "Earlier result, already discussed at your visit.";
		labResult(chiamaka, okafor, lab.getId(), "LIPID", now.minusDays(180), earlier,
				List.of(new Line("Total", "6.4", "mmol/L", "Under 5.2", H),
						new Line("LDL", "4.4", "mmol/L", "Under 3.0", H),
						new Line("HDL", "1.3", "mmol/L", "Over 1.2", N)));
		labResult(chiamaka, okafor, lab.getId(), "LIPID", now.minusDays(90), earlier,
				List.of(new Line("Total", "6.1", "mmol/L", "Under 5.2", H),
						new Line("LDL", "4.1", "mmol/L", "Under 3.0", H),
						new Line("HDL", "1.3", "mmol/L", "Over 1.2", N)));
		labResult(chiamaka, okafor, lab.getId(), "LIPID", now.minusDays(1), null,
				List.of(new Line("Total", "5.9", "mmol/L", "Under 5.2", H),
						new Line("LDL", "3.8", "mmol/L", "Under 3.0", H),
						new Line("HDL", "1.4", "mmol/L", "Over 1.2", N)));

		labResult(ibrahim, okafor, lab.getId(), "HBA1C", now.minusDays(180), earlier,
				List.of(new Line("HbA1c", "7.2", "%", "Under 7.0", H)));
		labResult(ibrahim, okafor, lab.getId(), "HBA1C", now.minusDays(90), earlier,
				List.of(new Line("HbA1c", "7.6", "%", "Under 7.0", H)));
		labResult(ibrahim, okafor, lab.getId(), "HBA1C", now.minusDays(2), null,
				List.of(new Line("HbA1c", "8.1", "%", "Under 7.0", H)));

		labResult(bola, okafor, lab.getId(), "CXR", now.minusDays(2), null,
				List.of(new Line("Lungs", "Clear", null, "No shadow or fluid", N),
						new Line("Heart size", "Normal", null, null, N)));

		// One still waiting for a sample.
		LabOrder fbc = new LabOrder();
		fbc.setPatient(bola);
		fbc.setTestCode("FBC");
		fbc.setPriority(LabOrder.Priority.ROUTINE);
		fbc.setStatus(LabOrder.Status.ORDERED);
		fbc.setOrderedBy(okafor);
		fbc.setOrderedAt(now.minusHours(1));
		labOrders.save(fbc);
	}

	/**
	 * A reported result. With a message it is signed already; without one it waits for
	 * the doctor.
	 */
	private void labResult(Patient p, com.hospitalManagement.demo.doctors.Doctor doctor, java.util.UUID labId,
			String test, java.time.OffsetDateTime at, String signedMessage, List<Line> lines) {
		LabOrder o = new LabOrder();
		o.setPatient(p);
		o.setTestCode(test);
		o.setPriority(LabOrder.Priority.ROUTINE);
		o.setStatus(signedMessage == null ? LabOrder.Status.RESULTED : LabOrder.Status.SIGNED);
		o.setOrderedBy(doctor);
		o.setOrderedAt(at.minusHours(6));
		o.setCollectedBy(labId);
		o.setCollectedAt(at.minusHours(5));
		labOrders.saveAndFlush(o);
		LabResult r = new LabResult();
		r.setOrderId(o.getId());
		r.setReportedBy(labId);
		r.setReportedAt(at);
		if (signedMessage != null) {
			r.setSignedBy(doctor.getId());
			r.setSignedAt(at.plusHours(4));
			r.setPatientMessage(signedMessage);
		}
		int pos = 1;
		for (Line l : lines) {
			LabResultValue v = new LabResultValue();
			v.setResult(r);
			v.setPosition(pos++);
			v.setLabel(l.label());
			v.setValue(l.value());
			v.setValueNumeric(l.value().matches("\\d+(\\.\\d+)?") ? new java.math.BigDecimal(l.value()) : null);
			v.setUnit(l.unit());
			v.setRangeText(l.range());
			v.setFlag(l.flag());
			r.getValues().add(v);
		}
		labResults.save(r);
	}

	/**
	 * A pharmacy queue in every state: new, being prepared by Sani, and ready to collect.
	 */
	private void seedPharmacy() throws Exception {
		Patient chiamaka = patientByEmail(PATIENT_EMAIL);
		if (!prescriptions.findByPatientIdOrderByPrescribedAtDesc(chiamaka.getId()).isEmpty()) {
			return;
		}
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var sani = staffRepository.findByEmailHashAndActiveTrue(encryptService.hash("sani.garba@demo.ilera.ng"))
			.orElseThrow()
			.getId();
		var ese = staffRepository.findByEmailHashAndActiveTrue(encryptService.hash("ese.okon@demo.ilera.ng"))
			.orElseThrow()
			.getId();
		var now = java.time.OffsetDateTime.now(clock);
		java.util.Map<String, Medicine> byLabel = new java.util.HashMap<>();
		medicines.findAll().forEach((m) -> byLabel.put(m.label(), m));

		Prescription a = rx(patientByEmail("femi.patient@demo.ilera.ng"), okafor, now.minusMinutes(20),
				Prescription.Status.NEW);
		item(a, byLabel.get("Paracetamol 1 g"), "Take 1 tablet up to 4 times a day for pain. No more than 4 in a day.",
				16);
		prescriptions.save(a);

		Prescription b = rx(patientByEmail("ibrahim.patient@demo.ilera.ng"), okafor, now.minusMinutes(40),
				Prescription.Status.PREPARING);
		b.setPreparedBy(sani);
		b.setPreparingAt(now.minusMinutes(10));
		item(b, byLabel.get("Metformin 500 mg"), "Take 1 tablet twice a day, with food.", 60);
		prescriptions.save(b);

		Prescription c = rx(chiamaka, okafor, now.minusHours(2), Prescription.Status.READY);
		c.setPreparedBy(sani);
		c.setPreparingAt(now.minusMinutes(100));
		c.setCheckedBy(ese);
		c.setReadyAt(now.minusMinutes(90));
		item(c, byLabel.get("Amlodipine 10 mg"), "Take 1 tablet every morning. For blood pressure.", 30);
		item(c, byLabel.get("Atorvastatin 20 mg"), "Take 1 tablet every night.", 30);
		prescriptions.save(c);

		Prescription d = rx(patientByEmail("danjuma.patient@demo.ilera.ng"), okafor, now.minusDays(5),
				Prescription.Status.READY);
		d.setPreparedBy(ese);
		d.setPreparingAt(now.minusDays(5).plusMinutes(20));
		d.setCheckedBy(sani);
		d.setReadyAt(now.minusDays(5).plusMinutes(40));
		item(d, byLabel.get("Metformin 500 mg"), "Take 1 tablet twice a day, with food.", 60);
		prescriptions.save(d);
	}

	private static Prescription rx(Patient p, com.hospitalManagement.demo.doctors.Doctor doctor,
			java.time.OffsetDateTime at, Prescription.Status status) {
		Prescription rx = new Prescription();
		rx.setPatient(p);
		rx.setPrescribedBy(doctor);
		rx.setPrescribedAt(at);
		rx.setStatus(status);
		return rx;
	}

	private static void item(Prescription rx, Medicine m, String directions, int quantity) {
		PrescriptionItem i = new PrescriptionItem();
		i.setPrescription(rx);
		i.setPosition(rx.getItems().size() + 1);
		i.setMedicine(m);
		i.setDirections(directions);
		i.setQuantity(quantity);
		rx.getItems().add(i);
	}

	/**
	 * Two patients on wards, one waiting for a bed, a bed to clean, and today's theatre
	 * list.
	 */
	private void seedWardsAndTheatre() throws Exception {
		if (admissions.count() > 0) {
			return;
		}
		var okafor = doctorRepository.findByEmailHash(encryptService.hash("adaeze.okafor@demo.ilera.ng")).orElseThrow();
		var toyin = staffNumberAccount("ENU-0101");
		Patient rukayat = patientByEmail("rukayat.patient@demo.ilera.ng");
		Patient tunde = patientByEmail("tunde.patient@demo.ilera.ng");
		var now = java.time.OffsetDateTime.now(clock);
		var byCode = new java.util.HashMap<String, java.util.UUID>();
		wards.findAll().forEach((w) -> byCode.put(w.getCode(), w.getId()));
		java.util.function.BiFunction<String, String, Bed> bed = (code, label) -> beds
			.findByWardIdOrderByPosition(byCode.get(code))
			.stream()
			.filter((b) -> b.getLabel().equals(label))
			.findFirst()
			.orElseThrow();

		Bed b3 = bed.apply("W2", "Bed 3");
		b3.setState(Bed.State.OCCUPIED);
		beds.save(b3);
		Admission a = new Admission();
		a.setPatient(rukayat);
		a.setWardId(byCode.get("W2"));
		a.setBedId(b3.getId());
		a.setStatus(Admission.Status.ADMITTED);
		a.setReason("Fast, uneven heartbeat. Medicine through a drip, heart monitor.");
		a.setCarePlan("Heart monitor\nObservations every 2 hours");
		a.setRequestedBy(okafor);
		a.setRequestedAt(now.minusDays(3).minusHours(2));
		a.setBedGivenBy(toyin);
		a.setAdmittedAt(now.minusDays(3));
		admissions.save(a);

		Bed b7 = bed.apply("W2", "Bed 7");
		b7.setState(Bed.State.CLEANING);
		beds.save(b7);

		Admission wait = new Admission();
		wait.setPatient(tunde);
		wait.setWardId(byCode.get("W1"));
		wait.setStatus(Admission.Status.REQUESTED);
		wait.setReason("After hernia repair this morning. Pain relief, walking by evening.");
		wait.setCarePlan("Observations every 4 hours\nPain score with each check");
		wait.setRequestedBy(okafor);
		wait.setRequestedAt(now.minusMinutes(25));
		admissions.save(wait);

		var today = java.time.LocalDate.now(clock.withZone(ClockConfig.LAGOS));
		var rooms = theatres.findAllByOrderByPosition();
		Surgery done = surgery(tunde, okafor, rooms.get(0).getId(), "Hernia repair", today, "08:00", 120,
				Surgery.Status.DONE, now);
		Surgery later = surgery(rukayat, okafor, rooms.get(1).getId(), "Pacemaker fitting", today, "16:00", 90,
				Surgery.Status.BOOKED, now);
		for (Surgery.Check c : Surgery.Check.values()) {
			tick(done, c, okafor.getId(), done.getStartsAt().minusHours(1));
			if (c != Surgery.Check.ANAESTHETIST) {
				tick(later, c, okafor.getId(), now.minusHours(1));
			}
		}
	}

	/**
	 * Puts everything the seed made on the bills, as the services do for new records, and
	 * pays Chiamaka's clinic visit at the desk so her app has a receipt. Safe to run
	 * again.
	 */
	private void seedBilling() throws Exception {
		Integer existing = jdbc.queryForObject("SELECT count(*) FROM charge", Integer.class);
		if (existing != null && existing > 0) {
			return;
		}
		jdbc.query("SELECT patient_id, id FROM visit", rs -> {
			billing.charge(rs.getObject(1, java.util.UUID.class), Charge.Kind.VISIT, "CLINIC", "Clinic visit", 1,
					"VISIT", rs.getObject(2, java.util.UUID.class));
		});
		jdbc.query(
				"SELECT o.patient_id, o.id, o.test_code, t.name FROM lab_order o JOIN lab_test t ON t.code = o.test_code"
						+ " WHERE o.status <> 'CANCELLED'",
				rs -> {
					billing.charge(rs.getObject(1, java.util.UUID.class), Charge.Kind.LAB, rs.getString(3),
							rs.getString(4), 1, "LAB_ORDER", rs.getObject(2, java.util.UUID.class));
				});
		jdbc.query("SELECT p.patient_id, i.id, m.id, m.name, m.strength, i.quantity FROM prescription_item i"
				+ " JOIN prescription p ON p.id = i.prescription_id JOIN medicine m ON m.id = i.medicine_id"
				+ " WHERE p.status <> 'CANCELLED'", rs -> {
					billing.charge(rs.getObject(1, java.util.UUID.class), Charge.Kind.MEDICINE, rs.getString(3),
							rs.getString(4) + " " + rs.getString(5) + " × " + rs.getInt(6), rs.getInt(6), "RX_ITEM",
							rs.getObject(2, java.util.UUID.class));
				});
		jdbc.query("SELECT patient_id, id, procedure, extract(epoch FROM ends_at - starts_at)::int / 60 FROM surgery"
				+ " WHERE status <> 'CANCELLED'", rs -> {
					int hours = (rs.getInt(4) + 59) / 60;
					billing.charge(rs.getObject(1, java.util.UUID.class), Charge.Kind.THEATRE_HOUR, "STANDARD",
							rs.getString(3) + ", theatre time (" + hours + (hours == 1 ? " hour)" : " hours)"), hours,
							"SURGERY", rs.getObject(2, java.util.UUID.class));
				});
		// Date each line from when it was ordered, not from when the seed ran.
		jdbc.update(
				"UPDATE charge c SET created_at = v.arrived_at FROM visit v WHERE c.source_type = 'VISIT' AND v.id = c.source_id");
		jdbc.update(
				"UPDATE charge c SET created_at = o.ordered_at FROM lab_order o WHERE c.source_type = 'LAB_ORDER' AND o.id = c.source_id");
		jdbc.update("UPDATE charge c SET created_at = p.prescribed_at FROM prescription_item i JOIN prescription p"
				+ " ON p.id = i.prescription_id WHERE c.source_type = 'RX_ITEM' AND i.id = c.source_id");
		jdbc.update(
				"UPDATE charge c SET created_at = s.booked_at FROM surgery s WHERE c.source_type = 'SURGERY' AND s.id = c.source_id");
		Patient chiamaka = patientByEmail(PATIENT_EMAIL);
		var visits = billing.bill(chiamaka.getId())
			.due()
			.stream()
			.filter((l) -> l.kind() == Charge.Kind.VISIT)
			.map(com.hospitalManagement.demo.billing.BillingViews.Line::id)
			.toList();
		if (!visits.isEmpty()) {
			billing.payAtDesk(chiamaka.getId(),
					new com.hospitalManagement.demo.billing.BillingViews.DeskPayment(visits,
							com.hospitalManagement.demo.billing.Payment.Method.CARD_AT_DESK),
					staffNumberAccount("ENU-0101"));
		}
	}

	/**
	 * Crew on two vans, one van out on a red job, an app request waiting for a nurse, one
	 * van being cleaned and one off the road. Safe to run again.
	 */
	private void seedAmbulance() throws Exception {
		// Development data for finance to replace: ₦15,000 + ₦500 per km of road. Only
		// the dev profile seeds this; elsewhere no trip is charged until finance sets it.
		jdbc.update(
				"INSERT INTO ambulance_price (id, base_kobo, per_km_kobo, updated_by, updated_at)"
						+ " VALUES (true, 1500000, 50000, ?, now()) ON CONFLICT (id) DO NOTHING",
				staffNumberAccount("ENU-0101"));
		Integer existing = jdbc.queryForObject("SELECT count(*) FROM ambulance_job", Integer.class);
		if (existing != null && existing > 0) {
			return;
		}
		java.util.function.Function<String, java.util.UUID> van = (sign) -> jdbc
			.queryForObject("SELECT id FROM ambulance WHERE call_sign = ?", java.util.UUID.class, sign);
		jdbc.update("INSERT INTO ambulance_crew (staff_id, ambulance_id) SELECT id, ? FROM staff WHERE staff_number = ?"
				+ " ON CONFLICT DO NOTHING", van.apply("AMB-2"), "ENU-0527");
		jdbc.update("INSERT INTO ambulance_crew (staff_id, ambulance_id) SELECT id, ? FROM staff WHERE staff_number = ?"
				+ " ON CONFLICT DO NOTHING", van.apply("AMB-1"), "ENU-0526");
		var now = java.time.OffsetDateTime.now(clock);
		var funke = staffNumberAccount("ENU-0233");

		java.util.UUID red = jdbc.queryForObject(
				"""
						INSERT INTO ambulance_job (source, priority, status, complaint, patient_description, caller_name, caller_phone,
						    location_text, ambulance_id, taken_by, created_at, dispatched_at)
						VALUES ('CALL', 'RED', 'DISPATCHED', 'Chest pain to the left arm, sweating', 'Man, about 70',
						    'Bola, his daughter', '08000004411', 'Blue gate, opposite the filling station, Zik Avenue', ?, ?, ?, ?)
						RETURNING id""",
				java.util.UUID.class, van.apply("AMB-2"), funke, now.minusMinutes(9), now.minusMinutes(6));
		jdbc.update("UPDATE ambulance SET state = 'ON_JOB' WHERE call_sign = 'AMB-2'");
		jdbc.update(
				"INSERT INTO ambulance_job_event (job_id, at, by_staff, kind, text) VALUES (?, ?, ?, 'STATUS', ?),"
						+ " (?, ?, ?, 'STATUS', ?), (?, ?, ?, 'NOTE', ?)",
				red, now.minusMinutes(9), funke, "Call taken · red", red, now.minusMinutes(6), funke, "AMB-2 sent", red,
				now.minusMinutes(5), funke, "Her brother is opening the gate. Red shirt.");

		var femi = patientByEmail("femi.patient@demo.ilera.ng");
		java.util.UUID app = jdbc.queryForObject(
				"""
						INSERT INTO ambulance_job (source, status, complaint, patient_id, caller_name, location_text, created_at)
						VALUES ('APP', 'NEW', 'Fainted', ?, 'Femi Ojo', '4 Ogui Road, beside the pharmacy', ?) RETURNING id""",
				java.util.UUID.class, femi.getId(), now.minusMinutes(2));
		jdbc.update(
				"INSERT INTO ambulance_job_event (job_id, at, kind, text) VALUES (?, ?, 'STATUS', 'Asked for in the app')",
				app, now.minusMinutes(2));

		jdbc.update("UPDATE ambulance SET state = 'CLEANING' WHERE call_sign = 'AMB-3'");
		jdbc.update(
				"UPDATE ambulance SET state = 'OFF_ROAD', note = 'Brakes being fixed, back tomorrow' WHERE call_sign = 'AMB-4'");
	}

	private Surgery surgery(Patient p, com.hospitalManagement.demo.doctors.Doctor surgeon, java.util.UUID theatreId,
			String procedure, java.time.LocalDate day, String time, int minutes, Surgery.Status status,
			java.time.OffsetDateTime now) {
		Surgery s = new Surgery();
		s.setPatient(p);
		s.setProcedure(procedure);
		s.setUrgency(Surgery.Urgency.WEEK);
		s.setTheatreId(theatreId);
		s.setStartsAt(day.atTime(LocalTime.parse(time)).atZone(ClockConfig.LAGOS).toOffsetDateTime());
		s.setEndsAt(s.getStartsAt().plusMinutes(minutes));
		s.setSurgeon(surgeon);
		s.setStatus(status);
		s.setBookedAt(now.minusDays(4));
		if (status == Surgery.Status.DONE) {
			s.setStartedAt(s.getStartsAt());
			s.setFinishedAt(s.getEndsAt());
		}
		return surgeries.saveAndFlush(s);
	}

	private void tick(Surgery s, Surgery.Check c, java.util.UUID by, java.time.OffsetDateTime at) {
		jdbc.update("INSERT INTO surgery_check (surgery_id, check_key, done_by, done_at) VALUES (?, ?, ?, ?)",
				s.getId(), c.name(), by, at);
	}

	private java.util.UUID staffNumberAccount(String staffNumber) {
		return staffPinRepository.findById(staffNumber).orElseThrow().getAccountId();
	}

}
