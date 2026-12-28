package com.hospitalManagement.demo.ambulance;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * The ambulance fee: the base amount plus the rate per kilometre of road from the pickup
 * to where the van went, put on the patient's bill once the hospital has taken the
 * handover. Never before or during a trip. A fee that cannot be worked out yet (no price,
 * no road distance, or the patient not on a record) waits and is tried again for 30 days.
 */
@Service
public class AmbulanceFees {

	public record Price(long baseKobo, long perKmKobo, OffsetDateTime updatedAt) {
	}

	public record NewPrice(@Min(0) @Max(100_000_000) long baseKobo, @Min(0) @Max(10_000_000) long perKmKobo) {
	}

	private final JdbcTemplate jdbc;

	private final RouteService routes;

	private final BillingService billing;

	private final Clock clock;

	private final boolean scheduled;

	public AmbulanceFees(JdbcTemplate jdbc, RouteService routes, BillingService billing, Clock clock,
			@Value("${ambulance.fees.scheduled:true}") boolean scheduled) {
		this.jdbc = jdbc;
		this.routes = routes;
		this.billing = billing;
		this.clock = clock;
		this.scheduled = scheduled;
	}

	/** The price now, or null when finance has not set one. */
	public Price price() {
		List<Price> p = jdbc.query("SELECT base_kobo, per_km_kobo, updated_at FROM ambulance_price",
				(rs, i) -> new Price(rs.getLong(1), rs.getLong(2), rs.getObject(3, OffsetDateTime.class)));
		return p.isEmpty() ? null : p.get(0);
	}

	/** Finance sets the price. It applies to trips worked out from now on. */
	@Transactional
	public Price setPrice(NewPrice in, UUID by) {
		jdbc.update(
				"""
						INSERT INTO ambulance_price (id, base_kobo, per_km_kobo, updated_by, updated_at) VALUES (true, ?, ?, ?, ?)
						ON CONFLICT (id) DO UPDATE SET base_kobo = EXCLUDED.base_kobo, per_km_kobo = EXCLUDED.per_km_kobo,
						    updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at
						""",
				in.baseKobo(), in.perKmKobo(), by, OffsetDateTime.now(clock));
		return price();
	}

	@Scheduled(fixedDelayString = "PT2M", initialDelayString = "PT1M")
	public void scheduledRun() {
		if (scheduled) {
			run();
		}
	}

	/** Works out every fee that is due. Returns how many went on a bill. */
	public int run() {
		List<UUID> due = jdbc.queryForList("""
				SELECT id FROM ambulance_job
				WHERE fee_state IN ('PENDING', 'NO_PRICE', 'NO_DISTANCE', 'NO_PATIENT') AND closed_at >= ?
				""", UUID.class, OffsetDateTime.now(clock).minusDays(30));
		int charged = 0;
		for (UUID id : due) {
			if ("CHARGED".equals(workOut(id))) {
				charged++;
			}
		}
		return charged;
	}

	/** Returns the fee state it ends in. */
	public String workOut(UUID jobId) {
		Price p = price();
		if (p == null) {
			return state(jobId, "NO_PRICE", null, null);
		}
		RouteService.RouteView r = routes.route(jobId);
		if (r.km() == null) {
			return state(jobId, "NO_DISTANCE", null, null);
		}
		BigDecimal km = BigDecimal.valueOf(r.km()).setScale(1, RoundingMode.HALF_UP);
		long fee = p.baseKobo()
				+ km.multiply(BigDecimal.valueOf(p.perKmKobo())).setScale(0, RoundingMode.HALF_UP).longValue();
		Map<String, Object> j = jdbc.queryForMap(
				"""
						SELECT j.reference, coalesce(j.patient_id, (SELECT c.patient_id FROM er_case c
						                                            WHERE c.ambulance_job_id = j.id AND c.patient_id IS NOT NULL LIMIT 1)) AS patient
						FROM ambulance_job j WHERE j.id = ?
						""",
				jobId);
		UUID patient = (UUID) j.get("patient");
		if (patient == null) {
			return state(jobId, "NO_PATIENT", fee, km);
		}
		billing
			.chargeAmount(
					patient, Charge.Kind.AMBULANCE, "Ambulance " + j.get("reference") + ": " + naira(p.baseKobo())
							+ " + " + km.toPlainString() + " km × " + naira(p.perKmKobo()),
					fee, "AMBULANCE_JOB", jobId);
		return state(jobId, "CHARGED", fee, km);
	}

	/** What the control room sees about a job's fee. */
	public record Fee(String state, Long kobo, BigDecimal km) {
	}

	public Fee fee(UUID jobId) {
		List<Fee> f = jdbc.query("SELECT fee_state, fee_kobo, fee_km FROM ambulance_job WHERE id = ?",
				(rs, i) -> new Fee(rs.getString(1), (Long) rs.getObject(2), rs.getBigDecimal(3)), jobId);
		if (f.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that job.");
		}
		return f.get(0);
	}

	private String state(UUID jobId, String state, Long fee, BigDecimal km) {
		jdbc.update(
				"UPDATE ambulance_job SET fee_state = ?, fee_kobo = ?, fee_km = ? WHERE id = ? AND fee_state <> 'CHARGED'",
				state, fee, km, jobId);
		return state;
	}

	private static String naira(long kobo) {
		return "₦" + String.format(java.util.Locale.UK, "%,d", kobo / 100)
				+ (kobo % 100 == 0 ? "" : String.format(".%02d", kobo % 100));
	}

}
