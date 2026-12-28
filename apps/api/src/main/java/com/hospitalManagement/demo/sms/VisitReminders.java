package com.hospitalManagement.demo.sms;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.hospitalManagement.demo.config.ClockConfig;

/**
 * At 17:00 Lagos time, texts everyone with a visit tomorrow who said yes to reminders.
 * The text has the day and time only: no doctor, department or reason, since anyone can
 * read a locked phone. Each visit gets one reminder at most, even if it is moved.
 */
@Service
public class VisitReminders {

	private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK);

	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.UK);

	private final JdbcTemplate jdbc;

	private final SmsService sms;

	private final Clock clock;

	private final boolean scheduled;

	public VisitReminders(JdbcTemplate jdbc, SmsService sms, Clock clock,
			@Value("${sms.reminders.scheduled:true}") boolean scheduled) {
		this.jdbc = jdbc;
		this.sms = sms;
		this.clock = clock;
		this.scheduled = scheduled;
	}

	@Scheduled(cron = "0 0 17 * * *", zone = "Africa/Lagos")
	public void evening() {
		if (scheduled && sms.enabled()) {
			sendForTomorrow();
		}
	}

	/** Returns how many were tried (sent, failed or with no number). */
	public int sendForTomorrow() {
		LocalDate tomorrow = LocalDate.now(clock.withZone(ClockConfig.LAGOS)).plusDays(1);
		var due = jdbc.query("""
				SELECT a.id, a.patient_id, a.appointment_time
				FROM appointment a JOIN patients p ON p.id = a.patient_id
				JOIN LATERAL (SELECT granted FROM patient_consent c
				              WHERE c.patient_id = a.patient_id AND c.kind = 'REMINDERS'
				              ORDER BY recorded_at DESC LIMIT 1) said ON said.granted
				WHERE a.appointment_date = ? AND a.status IN ('PENDING', 'CONFIRMED') AND p.died_at IS NULL
				  AND NOT EXISTS (SELECT 1 FROM sms_message m WHERE m.kind = 'VISIT_REMINDER' AND m.reference = a.id)
				""", (rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
				rs.getObject(3, LocalTime.class) }, tomorrow);
		int tried = 0;
		for (Object[] a : due) {
			String body = "Ìlera: a reminder of your visit tomorrow, " + DAY.format(tomorrow) + " at "
					+ TIME.format((LocalTime) a[2]) + ". To change it, open the Ìlera app.";
			if (sms.send(SmsService.Kind.VISIT_REMINDER, (UUID) a[0], SmsService.Who.PATIENT, (UUID) a[1],
					body) != null) {
				tried++;
			}
		}
		return tried;
	}

}
