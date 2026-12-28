package com.hospitalManagement.demo.sms;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.hospitalManagement.demo.appointment.Appointment;
import com.hospitalManagement.demo.appointment.AppointmentRepository;
import com.hospitalManagement.demo.appointment.AppointmentStatus;
import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.consent.ConsentKind;
import com.hospitalManagement.demo.consent.ConsentService;
import com.hospitalManagement.demo.doctors.Doctor;
import com.hospitalManagement.demo.doctors.DoctorDTO;
import com.hospitalManagement.demo.doctors.DoctorService;
import com.hospitalManagement.demo.emergency.PagingService;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientDTO;
import com.hospitalManagement.demo.patients.PatientService;

/** Texts go out once, only to people who said yes, and say nothing private. */
@SpringBootTest
@ActiveProfiles("test")
class SmsIntegrationTest {

	@MockitoBean
	SmsGateway gateway;

	@Autowired
	VisitReminders reminders;

	@Autowired
	PagingService paging;

	@Autowired
	PatientService patients;

	@Autowired
	DoctorService doctors;

	@Autowired
	ConsentService consents;

	@Autowired
	AppointmentRepository appointments;

	@Autowired
	JdbcTemplate jdbc;

	String run;

	Doctor doctor;

	@BeforeEach
	void setUp() {
		when(gateway.enabled()).thenReturn(true);
		when(gateway.send(anyString(), anyString(), anyString())).thenReturn("m-1");
		run = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		DoctorDTO d = new DoctorDTO();
		d.setFirstName("Sms");
		d.setLastName("Doc" + run);
		d.setEmail("sdoc-" + run + "@test.ilera.ng");
		d.setPhoneNumber("0803 111 2222");
		d.setAddress("Test");
		d.setGender("Female");
		d.setDateOfBirth(LocalDate.of(1980, 1, 1));
		d.setPassword("test-pass-1234");
		d.setSpecialization("Cardiology");
		d.setLicenseNumber("SLIC-" + run);
		d.setDepartment("Heart");
		d.setQualifications("MBBS");
		d.setGraduationYear(LocalDate.of(2005, 1, 1));
		d.setJoiningDate(LocalDate.of(2020, 1, 1));
		d.setStartTime(LocalTime.of(8, 0));
		d.setEndTime(LocalTime.of(17, 0));
		d.setIsAvailable(true);
		doctor = doctors.createDoctor(d);
	}

	@Test
	void visitRemindersGoOnceToPatientsWhoSaidYesWithTheTimeOnly() {
		Patient yes = patient("Yes", "08031234567");
		Patient no = patient("No", "08037654321");
		consents.record(yes.getId(), ConsentKind.REMINDERS, true, "v1", yes.getId());
		consents.record(no.getId(), ConsentKind.REMINDERS, false, "v1", no.getId());
		LocalDate tomorrow = LocalDate.now(ClockConfig.LAGOS).plusDays(1);
		Appointment a = book(yes, tomorrow);
		Appointment b = book(no, tomorrow);

		reminders.sendForTomorrow();
		verify(gateway).send(
				eq("+2348031234567"), argThat(body -> body.contains("tomorrow") && body.contains("09:30")
						&& !body.contains("Doc" + run) && !body.contains("Private")),
				eq("VISIT_REMINDER-" + a.getId()));
		verify(gateway, never()).send(eq("+2348037654321"), anyString(), anyString());
		assertThat(status(a.getId())).isEqualTo("SENT");
		assertThat(status(b.getId())).isNull();

		// The next run does not text them again.
		reminders.sendForTomorrow();
		verify(gateway).send(eq("+2348031234567"), anyString(), anyString());
	}

	@Test
	void aPagedDoctorIsTextedThePlaceButNeverTheSummary() {
		var page = paging.page(
				new PagingService.NewPage(null, doctor.getId(), "Resus 2", "Bola Ade, chest pain " + run),
				UUID.randomUUID());
		verify(gateway).send(eq("+2348031112222"),
				argThat(body -> body.contains("Resus 2") && !body.contains("Bola") && !body.contains(run)),
				eq("EMERGENCY_PAGE-" + page.id()));
	}

	@Test
	void nothingIsSentWhileSmsIsOff() {
		when(gateway.enabled()).thenReturn(false);
		Patient yes = patient("Off", "08030000001");
		consents.record(yes.getId(), ConsentKind.REMINDERS, true, "v1", yes.getId());
		Appointment a = book(yes, LocalDate.now(ClockConfig.LAGOS).plusDays(1));
		new SmsService(jdbc, gateway, null, java.time.Clock.systemUTC()).send(SmsService.Kind.VISIT_REMINDER, a.getId(),
				SmsService.Who.PATIENT, yes.getId(), "x");
		verify(gateway, never()).send(any(), any(), any());
		assertThat(status(a.getId())).isEqualTo("OFF");
	}

	@Test
	void nigerianNumbersAreWrittenOneWay() {
		assertThat(SmsService.nigerian("0803 123 4567")).isEqualTo("+2348031234567");
		assertThat(SmsService.nigerian("+234 803 123 4567")).isEqualTo("+2348031234567");
		assertThat(SmsService.nigerian("2348031234567")).isEqualTo("+2348031234567");
		assertThat(SmsService.nigerian("080312")).isNull();
		assertThat(SmsService.nigerian("not a number")).isNull();
	}

	private String status(UUID appointment) {
		var s = jdbc.queryForList("SELECT status FROM sms_message WHERE kind = 'VISIT_REMINDER' AND reference = ?",
				String.class, appointment);
		return s.isEmpty() ? null : s.get(0);
	}

	private Patient patient(String first, String phone) {
		PatientDTO p = new PatientDTO();
		p.setFirstName(first);
		p.setLastName("Sms" + run);
		p.setEmail(first.toLowerCase() + "-s" + run + "@test.ilera.ng");
		p.setPassword("test-pass-1234");
		p.setPhoneNumber(phone);
		p.setAddress("1 Test Road");
		p.setDateOfBirth(LocalDate.of(1990, 1, 1));
		p.setGender(Patient.Gender.FEMALE);
		p.setEmergencyContactName("Kin");
		p.setEmergencyContactPhone("08000000001");
		p.setEmergencyContactRelationship("Sister");
		return patients.createPatient(p);
	}

	private Appointment book(Patient p, LocalDate day) {
		Appointment a = new Appointment();
		a.setPatient(p);
		a.setDoctor(doctor);
		a.setAppointmentDate(day);
		a.setAppointmentTime(LocalTime.of(9, 30));
		a.setReason("Private reason " + run);
		a.setStatus(AppointmentStatus.CONFIRMED);
		return appointments.save(a);
	}

}
