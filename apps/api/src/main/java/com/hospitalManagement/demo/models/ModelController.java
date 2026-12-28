package com.hospitalManagement.demo.models;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.security.CurrentUserService;

/**
 * The admin's view of every model: its card, how it has done, and the de-identified copy.
 */
@RestController
@RequestMapping("/api/admin")
public class ModelController {

	private final ModelReports reports;

	private final PredictionLog log;

	private final DeidentifiedCopy copy;

	private final CurrentUserService currentUser;

	private final MlClient ml;

	public ModelController(ModelReports reports, PredictionLog log, DeidentifiedCopy copy,
			CurrentUserService currentUser, MlClient ml) {
		this.ml = ml;
		this.reports = reports;
		this.log = log;
		this.copy = copy;
		this.currentUser = currentUser;
	}

	public record Overview(List<ModelReports.Report> models, DeidentifiedCopy.Build research, MlClient.Status ml) {
	}

	@GetMapping("/models")
	public Overview models() {
		return new Overview(reports.all(), copy.last(), ml.status());
	}

	/**
	 * Takes today's snapshot and fills in outcomes now, instead of waiting for the hourly
	 * run.
	 */
	@PostMapping("/models/run")
	public PredictionLog.Run run() {
		return log.run();
	}

	@PostMapping("/research/rebuild")
	public DeidentifiedCopy.Build rebuild() {
		return copy.rebuild(currentUser.signedIn().getId());
	}

}
