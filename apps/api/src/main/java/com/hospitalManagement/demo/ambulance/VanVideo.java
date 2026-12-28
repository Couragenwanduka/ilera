package com.hospitalManagement.demo.ambulance;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.calls.CallService;
import com.hospitalManagement.demo.calls.CallViews;
import com.hospitalManagement.demo.messages.MessageService;

/**
 * Live video from the van: the crew on a job rings the control-room nurse who took it, on
 * the same calls service as every staff call (mediasoup, nothing recorded). The call is
 * about the job's patient when the patient is known, so the nurse can open the record
 * beside it.
 */
@Service
public class VanVideo {

	private final JdbcTemplate jdbc;

	private final MessageService messages;

	private final CallService calls;

	private final Clock clock;

	public VanVideo(JdbcTemplate jdbc, MessageService messages, CallService calls, Clock clock) {
		this.jdbc = jdbc;
		this.messages = messages;
		this.calls = calls;
		this.clock = clock;
	}

	@Transactional
	public CallViews.Call call(UUID crewId) {
		List<Map<String, Object>> job = jdbc.queryForList("""
				SELECT j.id, j.taken_by, j.patient_id FROM ambulance_job j
				JOIN ambulance_crew c ON c.ambulance_id = j.ambulance_id
				WHERE c.staff_id = ? AND j.status IN ('DISPATCHED', 'ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL')
				""", crewId);
		if (job.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Your van has no job now.");
		}
		UUID jobId = (UUID) job.get(0).get("id");
		UUID nurse = (UUID) job.get(0).get("taken_by");
		if (nurse == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"No one in the control room has taken this job. Use the radio or phone.");
		}
		UUID conversation = messages.with(crewId, nurse).id();
		CallViews.Call c = calls.start(crewId, new CallViews.Start(conversation, true));
		UUID patient = (UUID) job.get(0).get("patient_id");
		if (patient != null && c.startedByMe() && c.about() == null) {
			c = calls.setAbout(c.id(), crewId, patient);
		}
		jdbc.update("INSERT INTO ambulance_job_event (job_id, at, by_staff, kind, text) VALUES (?, ?, ?, 'NOTE', ?)",
				jobId, OffsetDateTime.now(clock), crewId, "Video call to the control room");
		return c;
	}

}
