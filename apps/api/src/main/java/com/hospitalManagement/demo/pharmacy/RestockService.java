package com.hospitalManagement.demo.pharmacy;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;
import com.hospitalManagement.demo.forecasts.ForecastService;
import com.hospitalManagement.demo.forecasts.ForecastViews;
import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Restock requests. The pharmacy asks; the admin approves, changing amounts if needed, or
 * sends it back with a reason; the pharmacy receives what came, each line as a new batch.
 * Nothing is bought by Ìlera: approval is the go-ahead to order from the store.
 */
@Service
public class RestockService {

	/** A suggestion covers about six weeks of use. */
	static final int COVER_DAYS = 42;

	public record Request(UUID id, String reference, String status, String note, String askedBy, OffsetDateTime askedAt,
			String decidedBy, OffsetDateTime decidedAt, String decisionNote, String receivedBy,
			OffsetDateTime receivedAt, List<Line> lines, Long totalKobo) {
	}

	public record Line(UUID id, UUID medicineId, String medicine, int inStock, Integer daysLeft, int askedQty,
			Integer approvedQty, Integer receivedQty, Long unitCostKobo, UUID batchId) {
	}

	public record Board(List<Request> open, List<Request> recent, long receivedThisMonthKobo) {
	}

	public record Suggestion(UUID medicineId, String medicine, int inStock, int reorderLevel, Double perDay,
			Integer daysLeft, String status, int suggestedQty) {
	}

	public record NewLine(@NotNull UUID medicineId, @Min(1) @Max(100000) int quantity, @Min(0) Long unitCostKobo) {
	}

	public record NewRequest(@NotEmpty @Size(max = 40) List<@Valid NewLine> lines, @Size(max = 500) String note) {
	}

	public record Approval(@NotNull List<@Valid ApprovedLine> lines, @Size(max = 500) String note) {
	}

	public record ApprovedLine(@NotNull UUID lineId, @Min(0) @Max(100000) int quantity) {
	}

	public record SendBack(@NotNull @Size(min = 1, max = 500) String note) {
	}

	public record Receipt(@NotNull List<@Valid ReceivedLine> lines) {
	}

	/** quantity 0 means nothing came for this line; batch fields are then left out. */
	public record ReceivedLine(@NotNull UUID lineId, @Min(0) @Max(100000) int quantity, @Size(max = 40) String batchNo,
			LocalDate expiresOn) {
	}

	private final JdbcTemplate jdbc;

	private final BatchService batches;

	private final ForecastService forecasts;

	private final StaffNames staffNames;

	private final Clock clock;

	public RestockService(JdbcTemplate jdbc, BatchService batches, ForecastService forecasts, StaffNames staffNames,
			Clock clock) {
		this.jdbc = jdbc;
		this.batches = batches;
		this.forecasts = forecasts;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	/**
	 * Open requests, the last 30 days of closed ones, and what was received this month.
	 */
	public Board board() {
		Map<UUID, Integer> daysLeft = daysLeft();
		List<Request> open = requests("WHERE r.status IN ('ASKED', 'APPROVED') ORDER BY r.asked_at", daysLeft);
		List<Request> recent = requests(
				"WHERE r.status NOT IN ('ASKED', 'APPROVED') AND r.asked_at >= ? ORDER BY r.asked_at DESC", daysLeft,
				OffsetDateTime.now(clock).minusDays(30));
		LocalDate first = LocalDate.now(clock.withZone(ClockConfig.LAGOS)).withDayOfMonth(1);
		Long spent = jdbc.queryForObject("""
				SELECT coalesce(sum(l.received_qty * l.unit_cost_kobo), 0) FROM restock_line l
				JOIN restock_request r ON r.id = l.request_id
				WHERE r.status = 'RECEIVED' AND r.received_at >= ? AND l.unit_cost_kobo IS NOT NULL
				""", Long.class, first.atStartOfDay(ClockConfig.LAGOS).toOffsetDateTime());
		return new Board(open, recent, spent == null ? 0 : spent);
	}

	/**
	 * Medicines below the reorder line or with three weeks or less left, with about six
	 * weeks' worth.
	 */
	public List<Suggestion> suggestions() {
		Set<UUID> asked = new HashSet<>(jdbc.queryForList("""
				SELECT l.medicine_id FROM restock_line l JOIN restock_request r ON r.id = l.request_id
				WHERE r.status IN ('ASKED', 'APPROVED')
				""", UUID.class));
		return forecasts.stock()
			.medicines()
			.stream()
			.filter(l -> !asked.contains(l.medicineId()))
			.filter(l -> l.status() == ForecastViews.StockStatus.ORDER_NOW
					|| l.status() == ForecastViews.StockStatus.ORDER_SOON)
			.map(l -> {
				int qty = l.perDay() != null && l.perDay() > 0 ? (int) Math.ceil(l.perDay() * COVER_DAYS) - l.inStock()
						: l.reorderLevel() * 2 - l.inStock();
				return new Suggestion(l.medicineId(), l.name() + " " + l.strength(), l.inStock(), l.reorderLevel(),
						l.perDay(), l.daysLeft(), l.status().name(), Math.max(qty, 1));
			})
			.toList();
	}

	@Transactional
	public Request ask(NewRequest in, UUID by) {
		checkLines(in.lines());
		UUID id = UUID.randomUUID();
		jdbc.update("INSERT INTO restock_request (id, status, note, asked_by, asked_at) VALUES (?, 'ASKED', ?, ?, ?)",
				id, blank(in.note()), by, OffsetDateTime.now(clock));
		insertLines(id, in.lines());
		return get(id);
	}

	/** The asker changes it before the admin decides. */
	@Transactional
	public Request change(UUID id, NewRequest in, UUID by) {
		Map<String, Object> r = lock(id);
		requireAsker(r, by);
		requireStatus(r, "ASKED", "The admin has already decided on this request.");
		checkLines(in.lines());
		jdbc.update("DELETE FROM restock_line WHERE request_id = ?", id);
		insertLines(id, in.lines());
		jdbc.update("UPDATE restock_request SET note = ? WHERE id = ?", blank(in.note()), id);
		return get(id);
	}

	@Transactional
	public Request cancel(UUID id, UUID by) {
		Map<String, Object> r = lock(id);
		requireAsker(r, by);
		requireStatus(r, "ASKED", "The admin has already decided on this request.");
		jdbc.update("UPDATE restock_request SET status = 'CANCELLED' WHERE id = ?", id);
		return get(id);
	}

	/** Every line gets an amount; 0 drops it. At least one line must stay. */
	@Transactional
	public Request approve(UUID id, Approval in, UUID by) {
		Map<String, Object> r = lock(id);
		requireStatus(r, "ASKED", "This request has already been decided.");
		Map<UUID, Integer> qty = new HashMap<>();
		in.lines().forEach(l -> qty.put(l.lineId(), l.quantity()));
		List<UUID> lines = jdbc.queryForList("SELECT id FROM restock_line WHERE request_id = ?", UUID.class, id);
		if (!qty.keySet().equals(new HashSet<>(lines))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Give an amount for every line, and only for this request's lines.");
		}
		if (qty.values().stream().allMatch(q -> q == 0)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Nothing is left on this request. Send it back instead.");
		}
		qty.forEach((line, q) -> jdbc.update("UPDATE restock_line SET approved_qty = ? WHERE id = ?", q, line));
		jdbc.update(
				"UPDATE restock_request SET status = 'APPROVED', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?",
				by, OffsetDateTime.now(clock), blank(in.note()), id);
		return get(id);
	}

	@Transactional
	public Request sendBack(UUID id, SendBack in, UUID by) {
		Map<String, Object> r = lock(id);
		requireStatus(r, "ASKED", "This request has already been decided.");
		jdbc.update(
				"UPDATE restock_request SET status = 'SENT_BACK', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?",
				by, OffsetDateTime.now(clock), in.note().trim(), id);
		return get(id);
	}

	/**
	 * What came. Each line with stock becomes a batch on the shelf. Short deliveries show
	 * on the request.
	 */
	@Transactional
	public Request receive(UUID id, Receipt in, UUID by) {
		Map<String, Object> r = lock(id);
		requireStatus(r, "APPROVED", "Only an approved request can be received.");
		Map<UUID, Object[]> lines = new HashMap<>();
		jdbc.query("SELECT id, medicine_id, approved_qty FROM restock_line WHERE request_id = ?", rs -> {
			lines.put(rs.getObject(1, UUID.class), new Object[] { rs.getObject(2, UUID.class), rs.getInt(3) });
		}, id);
		Set<UUID> given = new HashSet<>();
		for (ReceivedLine l : in.lines()) {
			given.add(l.lineId());
		}
		if (!given.equals(lines.keySet())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Say what came for every line, 0 if nothing did.");
		}
		for (ReceivedLine l : in.lines()) {
			Object[] line = lines.get(l.lineId());
			if (l.quantity() > (Integer) line[1] * 2) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"That is far more than was approved. Check the delivery note.");
			}
			UUID batchId = null;
			if (l.quantity() > 0) {
				if (l.batchNo() == null || l.batchNo().isBlank() || l.expiresOn() == null) {
					throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
							"Each line that came needs its batch number and expiry date.");
				}
				batchId = batches
					.receive(new BatchService.NewBatch((UUID) line[0], l.batchNo(), l.expiresOn(), l.quantity()), by)
					.id();
			}
			jdbc.update("UPDATE restock_line SET received_qty = ?, batch_id = ? WHERE id = ?", l.quantity(), batchId,
					l.lineId());
		}
		jdbc.update("UPDATE restock_request SET status = 'RECEIVED', received_by = ?, received_at = ? WHERE id = ?", by,
				OffsetDateTime.now(clock), id);
		return get(id);
	}

	// ---- Helpers
	// -------------------------------------------------------------------------

	private void checkLines(List<NewLine> lines) {
		Set<UUID> seen = new HashSet<>();
		for (NewLine l : lines) {
			if (!seen.add(l.medicineId())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The same medicine is on the request twice.");
			}
			Integer ok = jdbc.queryForObject("SELECT count(*) FROM medicine WHERE id = ? AND active", Integer.class,
					l.medicineId());
			if (ok == null || ok == 0) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That medicine is not on our list.");
			}
		}
	}

	private void insertLines(UUID requestId, List<NewLine> lines) {
		for (NewLine l : lines) {
			jdbc.update(
					"INSERT INTO restock_line (id, request_id, medicine_id, asked_qty, unit_cost_kobo) VALUES (?, ?, ?, ?, ?)",
					UUID.randomUUID(), requestId, l.medicineId(), l.quantity(), l.unitCostKobo());
		}
	}

	private Map<String, Object> lock(UUID id) {
		List<Map<String, Object>> r = jdbc
			.queryForList("SELECT status, asked_by FROM restock_request WHERE id = ? FOR UPDATE", id);
		if (r.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that request.");
		}
		return r.get(0);
	}

	private static void requireAsker(Map<String, Object> r, UUID by) {
		if (!by.equals(r.get("asked_by"))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the person who asked can change it.");
		}
	}

	private static void requireStatus(Map<String, Object> r, String status, String otherwise) {
		if (!status.equals(r.get("status"))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, otherwise);
		}
	}

	private Request get(UUID id) {
		return requests("WHERE r.id = ?", daysLeft(), id).get(0);
	}

	private List<Request> requests(String where, Map<UUID, Integer> daysLeft, Object... args) {
		List<Object[]> heads = jdbc.query("""
				SELECT r.id, r.reference, r.status, r.note, r.asked_by, r.asked_at, r.decided_by, r.decided_at,
				    r.decision_note, r.received_by, r.received_at
				FROM restock_request r
				""" + where,
				(rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						rs.getString(4), rs.getObject(5, UUID.class), rs.getObject(6, OffsetDateTime.class),
						rs.getObject(7, UUID.class), rs.getObject(8, OffsetDateTime.class), rs.getString(9),
						rs.getObject(10, UUID.class), rs.getObject(11, OffsetDateTime.class) },
				args);
		return heads.stream().map(h -> {
			List<Line> lines = jdbc.query("""
					SELECT l.id, l.medicine_id, m.name || ' ' || m.strength || ' ' || m.form, m.in_stock, l.asked_qty,
					    l.approved_qty, l.received_qty, l.unit_cost_kobo, l.batch_id
					FROM restock_line l JOIN medicine m ON m.id = l.medicine_id WHERE l.request_id = ? ORDER BY m.name
					""", (rs, i) -> new Line(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
					rs.getInt(4), daysLeft.get(rs.getObject(2, UUID.class)), rs.getInt(5), (Integer) rs.getObject(6),
					(Integer) rs.getObject(7), (Long) rs.getObject(8), rs.getObject(9, UUID.class)), h[0]);
			Long total = lines.stream().allMatch(l -> l.unitCostKobo() != null) ? lines.stream().mapToLong(l -> {
				int q = l.receivedQty() != null ? l.receivedQty()
						: l.approvedQty() != null ? l.approvedQty() : l.askedQty();
				return q * l.unitCostKobo();
			}).sum() : null;
			return new Request((UUID) h[0], (String) h[1], (String) h[2], (String) h[3], staffNames.of((UUID) h[4]),
					(OffsetDateTime) h[5], name((UUID) h[6]), (OffsetDateTime) h[7], (String) h[8],
					staffNames.of((UUID) h[9]), (OffsetDateTime) h[10], lines, total);
		}).toList();
	}

	/** Admins are not in StaffNames. */
	private String name(UUID id) {
		if (id == null) {
			return null;
		}
		List<String> a = jdbc.queryForList("SELECT first_name || ' ' || last_name FROM admin WHERE id = ?",
				String.class, id);
		return a.isEmpty() ? staffNames.of(id) : a.get(0);
	}

	private Map<UUID, Integer> daysLeft() {
		Map<UUID, Integer> out = new HashMap<>();
		forecasts.stock().medicines().forEach(l -> {
			if (l.daysLeft() != null) {
				out.put(l.medicineId(), l.daysLeft());
			}
		});
		return out;
	}

	private static String blank(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
