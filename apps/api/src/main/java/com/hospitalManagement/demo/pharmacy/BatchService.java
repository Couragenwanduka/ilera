package com.hospitalManagement.demo.pharmacy;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Stock by batch. Medicine leaves the shelf from the batch that runs out of date first,
 * and out-of-date stock is never given out. A batch is out of date from its expiry day
 * on. Stock from before batches were tracked has no batch and no expiry; it is used last.
 */
@Service
public class BatchService {

	public enum WriteOff {

		EXPIRED, DAMAGED, SENT_BACK

	}

	public record Batch(UUID id, UUID medicineId, String medicine, String shelf, String batchNo, LocalDate expiresOn,
			int received, int left, long daysLeft, boolean expired, OffsetDateTime receivedAt) {
	}

	public record Expiry(int days, int toWatch, int expired, int unitsExpired, List<Batch> batches) {
	}

	public record NewBatch(@NotNull UUID medicineId, @NotBlank @Size(max = 40) String batchNo,
			@NotNull @Future LocalDate expiresOn, @Min(1) @Max(100000) int quantity) {
	}

	public record NewWriteOff(@Min(1) int quantity, @NotNull WriteOff reason, @Size(max = 200) String note) {
	}

	private static final String SELECT = """
			SELECT b.id, b.medicine_id, m.name || ' ' || m.strength, m.shelf, b.batch_no, b.expires_on, b.received,
			    b.left_now, b.received_at
			FROM medicine_batch b JOIN medicine m ON m.id = b.medicine_id
			""";

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public BatchService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	/**
	 * Batches with stock left that run out of date within {@code days}, and any already
	 * out of date.
	 */
	public Expiry expiry(int days) {
		LocalDate today = today();
		List<Batch> list = jdbc.query(
				SELECT + " WHERE b.left_now > 0 AND b.expires_on <= ? ORDER BY b.expires_on, m.name", this::row,
				today.plusDays(days));
		int expired = (int) list.stream().filter(Batch::expired).count();
		int units = list.stream().filter(Batch::expired).mapToInt(Batch::left).sum();
		return new Expiry(days, list.size() - expired, expired, units, list);
	}

	public List<Batch> forMedicine(UUID medicineId) {
		return jdbc.query(SELECT + " WHERE b.medicine_id = ? AND b.left_now > 0 ORDER BY b.expires_on", this::row,
				medicineId);
	}

	/** A delivery comes in: a new batch, and the shelf total goes up. */
	@Transactional
	public Batch receive(NewBatch in, UUID by) {
		Integer active = jdbc.queryForObject("SELECT count(*) FROM medicine WHERE id = ? AND active", Integer.class,
				in.medicineId());
		if (active == null || active == 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That medicine is not on our list.");
		}
		if (!in.expiresOn().isAfter(today())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"This batch is already out of date. Do not put it on the shelf.");
		}
		String batchNo = in.batchNo().trim().toUpperCase();
		Integer same = jdbc.queryForObject("SELECT count(*) FROM medicine_batch WHERE medicine_id = ? AND batch_no = ?",
				Integer.class, in.medicineId(), batchNo);
		if (same != null && same > 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Batch " + batchNo + " is already on record for this medicine.");
		}
		UUID id = UUID.randomUUID();
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update(
				"""
						INSERT INTO medicine_batch (id, medicine_id, batch_no, expires_on, received, left_now, received_by, received_at)
						VALUES (?, ?, ?, ?, ?, ?, ?, ?)
						""",
				id, in.medicineId(), batchNo, in.expiresOn(), in.quantity(), in.quantity(), by, now);
		jdbc.update("UPDATE medicine SET in_stock = in_stock + ? WHERE id = ?", in.quantity(), in.medicineId());
		movement(in.medicineId(), in.quantity(), "RECEIVED", id, by, null);
		return get(id);
	}

	/**
	 * Out of date, damaged or sent back to the supplier. Comes off the shelf total too.
	 */
	@Transactional
	public Batch writeOff(UUID batchId, NewWriteOff in, UUID by) {
		List<int[]> b = jdbc.query("SELECT left_now FROM medicine_batch WHERE id = ? FOR UPDATE",
				(rs, i) -> new int[] { rs.getInt(1) }, batchId);
		if (b.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that batch.");
		}
		if (in.quantity() > b.get(0)[0]) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Only " + b.get(0)[0] + " are left in this batch.");
		}
		UUID medicineId = jdbc.queryForObject("SELECT medicine_id FROM medicine_batch WHERE id = ?", UUID.class,
				batchId);
		jdbc.update("UPDATE medicine_batch SET left_now = left_now - ? WHERE id = ?", in.quantity(), batchId);
		jdbc.update("UPDATE medicine SET in_stock = greatest(in_stock - ?, 0) WHERE id = ?", in.quantity(), medicineId);
		String note = in.reason().name() + (in.note() == null || in.note().isBlank() ? "" : ": " + in.note().trim());
		movement(medicineId, -in.quantity(), "WRITTEN_OFF", batchId, by,
				note.length() > 200 ? note.substring(0, 200) : note);
		return get(batchId);
	}

	/** Units left in batches that are out of date. These cannot be given out. */
	public int expiredLeft(UUID medicineId) {
		Integer n = jdbc.queryForObject(
				"SELECT coalesce(sum(left_now), 0) FROM medicine_batch WHERE medicine_id = ? AND expires_on <= ?",
				Integer.class, medicineId, today());
		return n == null ? 0 : n;
	}

	/**
	 * Units left in any batch. A shelf count cannot go below this without a write-off.
	 */
	public int inBatches(UUID medicineId) {
		Integer n = jdbc.queryForObject("SELECT coalesce(sum(left_now), 0) FROM medicine_batch WHERE medicine_id = ?",
				Integer.class, medicineId);
		return n == null ? 0 : n;
	}

	/**
	 * Takes {@code quantity} from the batches that run out of date first. Whatever the
	 * batches do not cover comes from untracked stock. The caller has already checked
	 * there is enough.
	 */
	void take(UUID medicineId, int quantity) {
		List<Object[]> batches = jdbc.query("""
				SELECT id, left_now FROM medicine_batch WHERE medicine_id = ? AND left_now > 0 AND expires_on > ?
				ORDER BY expires_on, received_at FOR UPDATE
				""", (rs, i) -> new Object[] { rs.getObject(1, UUID.class), rs.getInt(2) }, medicineId, today());
		int still = quantity;
		for (Object[] b : batches) {
			if (still == 0) {
				break;
			}
			int use = Math.min(still, (Integer) b[1]);
			jdbc.update("UPDATE medicine_batch SET left_now = left_now - ? WHERE id = ?", use, b[0]);
			still -= use;
		}
	}

	private Batch get(UUID id) {
		return jdbc.query(SELECT + " WHERE b.id = ?", this::row, id).get(0);
	}

	private Batch row(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
		LocalDate expires = rs.getObject(6, LocalDate.class);
		long daysLeft = ChronoUnit.DAYS.between(today(), expires);
		return new Batch(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4),
				rs.getString(5), expires, rs.getInt(7), rs.getInt(8), daysLeft, daysLeft <= 0,
				rs.getObject(9, OffsetDateTime.class));
	}

	private void movement(UUID medicineId, int change, String reason, UUID batchId, UUID by, String note) {
		jdbc.update("""
				INSERT INTO stock_movement (medicine_id, change, reason, batch_id, done_by, done_at, note)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				""", medicineId, change, reason, batchId, by, OffsetDateTime.now(clock), note);
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(ClockConfig.LAGOS));
	}

}
