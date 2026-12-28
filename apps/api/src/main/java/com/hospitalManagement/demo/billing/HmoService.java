package com.hospitalManagement.demo.billing;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * HMO and NHIA schemes. The admin adds each one and the share of the price it pays for
 * each kind of service; Ìlera sets no shares itself. The desk records a patient's scheme
 * and enrolee number. New bill lines then split (BillingService.cover), and finance gets
 * a claims list per scheme and month to send by hand. Lines already on a bill keep the
 * split they were made with.
 */
@Service
public class HmoService {

	static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");

	public record Hmo(UUID id, String name, boolean active, Map<Charge.Kind, Integer> cover) {
	}

	public record SaveHmo(@NotBlank @Size(max = 120) String name, boolean active,
			@NotNull Map<Charge.Kind, @Min(0) @Max(100) Integer> cover) {
	}

	public record SetScheme(@NotNull UUID hmoId, @NotBlank @Size(max = 40) String enroleeNumber) {
	}

	public record ClaimLine(UUID chargeId, OffsetDateTime at, String patientName, String hospitalNumber,
			String enroleeNumber, Charge.Kind kind, String description, long fullKobo, long hmoKobo, long patientKobo,
			String status) {
	}

	public record Claims(UUID hmoId, String hmo, String month, long totalKobo, List<ClaimLine> lines) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public HmoService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public List<Hmo> list() {
		Map<UUID, Map<Charge.Kind, Integer>> covers = new LinkedHashMap<>();
		jdbc.query("SELECT hmo_id, kind, share_percent FROM hmo_cover", rs -> {
			covers.computeIfAbsent(rs.getObject(1, UUID.class), k -> new LinkedHashMap<>())
				.put(Charge.Kind.valueOf(rs.getString(2)), rs.getInt(3));
		});
		return jdbc.query("SELECT id, name, active FROM hmo ORDER BY active DESC, name", (rs, i) -> {
			UUID id = rs.getObject(1, UUID.class);
			return new Hmo(id, rs.getString(2), rs.getBoolean(3), covers.getOrDefault(id, Map.of()));
		});
	}

	@Transactional
	public Hmo save(UUID id, SaveHmo in) {
		String name = in.name().trim();
		try {
			if (id == null) {
				id = jdbc.queryForObject("INSERT INTO hmo (name, active, created_at) VALUES (?, ?, ?) RETURNING id",
						UUID.class, name, in.active(), OffsetDateTime.now(clock));
			}
			else if (jdbc.update("UPDATE hmo SET name = ?, active = ? WHERE id = ?", name, in.active(), id) == 0) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that scheme.");
			}
		}
		catch (DuplicateKeyException e) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "There is already a scheme called " + name + ".");
		}
		jdbc.update("DELETE FROM hmo_cover WHERE hmo_id = ?", id);
		for (Map.Entry<Charge.Kind, Integer> c : in.cover().entrySet()) {
			if (c.getValue() != null && c.getValue() > 0) {
				jdbc.update("INSERT INTO hmo_cover (hmo_id, kind, share_percent) VALUES (?, ?, ?)", id,
						c.getKey().name(), c.getValue());
			}
		}
		UUID saved = id;
		return list().stream().filter(h -> h.id().equals(saved)).findFirst().orElseThrow();
	}

	/** The desk records the patient's scheme. Only lines added from now on are split. */
	@Transactional
	public void setScheme(UUID patientId, SetScheme in, UUID by) {
		Boolean active = jdbc.query("SELECT active FROM hmo WHERE id = ?", rs -> rs.next() ? rs.getBoolean(1) : null,
				in.hmoId());
		if (active == null) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that scheme.");
		}
		if (!active) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "That scheme is switched off.");
		}
		if (jdbc.queryForList("SELECT id FROM patients WHERE id = ?", UUID.class, patientId).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient.");
		}
		jdbc.update(
				"""
						INSERT INTO patient_hmo (patient_id, hmo_id, enrolee_number, set_by, set_at) VALUES (?, ?, ?, ?, ?)
						ON CONFLICT (patient_id) DO UPDATE SET hmo_id = EXCLUDED.hmo_id, enrolee_number = EXCLUDED.enrolee_number,
						    set_by = EXCLUDED.set_by, set_at = EXCLUDED.set_at
						""",
				patientId, in.hmoId(), in.enroleeNumber().trim(), by, OffsetDateTime.now(clock));
	}

	@Transactional
	public void clearScheme(UUID patientId) {
		jdbc.update("DELETE FROM patient_hmo WHERE patient_id = ?", patientId);
	}

	/**
	 * What one scheme owes for lines added in one month (Lagos time), cancelled ones left
	 * out.
	 */
	public Claims claims(UUID hmoId, YearMonth month) {
		String name = jdbc.query("SELECT name FROM hmo WHERE id = ?", rs -> rs.next() ? rs.getString(1) : null, hmoId);
		if (name == null) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that scheme.");
		}
		OffsetDateTime from = month.atDay(1).atStartOfDay(LAGOS).toOffsetDateTime();
		OffsetDateTime to = month.plusMonths(1).atDay(1).atStartOfDay(LAGOS).toOffsetDateTime();
		List<ClaimLine> lines = jdbc.query(
				"""
						SELECT c.id, c.created_at, p.first_name, p.last_name, p.hospital_number, c.hmo_enrolee, c.kind, c.description,
						       c.unit_kobo * c.quantity, c.hmo_kobo, c.amount_kobo, c.status
						FROM charge c JOIN patients p ON p.id = c.patient_id
						WHERE c.hmo_id = ? AND c.hmo_kobo > 0 AND c.status <> 'VOID' AND c.created_at >= ? AND c.created_at < ?
						ORDER BY c.created_at
						""",
				(rs, i) -> new ClaimLine(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class),
						(rs.getString(3) + " " + (rs.getString(4) == null ? "" : rs.getString(4))).trim(),
						rs.getString(5), rs.getString(6), Charge.Kind.valueOf(rs.getString(7)), rs.getString(8),
						rs.getLong(9), rs.getLong(10), rs.getLong(11), rs.getString(12)),
				hmoId, from, to);
		return new Claims(hmoId, name, month.toString(), lines.stream().mapToLong(ClaimLine::hmoKobo).sum(), lines);
	}

	/** The same list as a spreadsheet file, amounts in naira. */
	public String claimsCsv(Claims c) {
		StringBuilder b = new StringBuilder(
				"Date,Patient,Hospital number,Enrolee number,Service,Item,Full price (NGN),Scheme pays (NGN),Patient pays (NGN)\n");
		for (ClaimLine l : c.lines()) {
			b.append(String.join(",", l.at().atZoneSameInstant(LAGOS).toLocalDate().toString(), csv(l.patientName()),
					csv(l.hospitalNumber()), csv(l.enroleeNumber()), l.kind().name(), csv(l.description()),
					naira(l.fullKobo()), naira(l.hmoKobo()), naira(l.patientKobo())))
				.append('\n');
		}
		b.append(",,,,,Total,,").append(naira(c.totalKobo())).append(",\n");
		return b.toString();
	}

	private static String naira(long kobo) {
		return String.format(java.util.Locale.ROOT, "%d.%02d", kobo / 100, kobo % 100);
	}

	/** Quotes a field, and stops a spreadsheet reading it as a formula. */
	private static String csv(String v) {
		String s = v == null ? "" : v;
		if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) {
			s = "'" + s;
		}
		return "\"" + s.replace("\"", "\"\"") + "\"";
	}

}
