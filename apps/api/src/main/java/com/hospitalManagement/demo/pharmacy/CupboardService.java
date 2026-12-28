package com.hospitalManagement.demo.pharmacy;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.staff.StaffNames;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * The medicine cupboard on each ward. The pharmacy issues units from its shelf; each dose
 * a nurse gives takes units off; a count sets the number right. A dose is never held for
 * the count: when more was given than the cupboard shows, the number goes below zero and
 * asks for a count.
 */
@Service
public class CupboardService {

	public record Line(UUID medicineId, String medicine, int onHand, int givenLast7Days, String countedBy,
			OffsetDateTime countedAt, boolean needsCount) {
	}

	public record Move(String reason, int change, String note, String by, OffsetDateTime at) {
	}

	public record Issue(@NotNull UUID medicineId, @Min(1) @Max(10000) int quantity) {
	}

	public record Count(@Min(0) @Max(100000) int count, @Size(max = 200) String note) {
	}

	private final JdbcTemplate jdbc;

	private final BatchService batches;

	private final StaffNames staffNames;

	private final Clock clock;

	public CupboardService(JdbcTemplate jdbc, BatchService batches, StaffNames staffNames, Clock clock) {
		this.jdbc = jdbc;
		this.batches = batches;
		this.staffNames = staffNames;
		this.clock = clock;
	}

	public List<Line> cupboard(UUID wardId) {
		ward(wardId);
		return jdbc.query("""
				SELECT s.medicine_id, m.name || ' ' || m.strength, s.on_hand,
				    (SELECT coalesce(-sum(change), 0) FROM ward_stock_move v WHERE v.ward_id = s.ward_id
				        AND v.medicine_id = s.medicine_id AND v.reason = 'GIVEN' AND v.done_at > ?),
				    s.counted_by, s.counted_at
				FROM ward_stock s JOIN medicine m ON m.id = s.medicine_id
				WHERE s.ward_id = ? ORDER BY m.name
				""", (rs, i) -> new Line(rs.getObject(1, UUID.class), rs.getString(2), rs.getInt(3), rs.getInt(4),
				staffNames.of(rs.getObject(5, UUID.class)), rs.getObject(6, OffsetDateTime.class), rs.getInt(3) < 0),
				OffsetDateTime.now(clock).minusDays(7), wardId);
	}

	public List<Move> moves(UUID wardId, UUID medicineId) {
		return jdbc.query("""
				SELECT reason, change, note, done_by, done_at FROM ward_stock_move
				WHERE ward_id = ? AND medicine_id = ? ORDER BY done_at DESC LIMIT 30
				""",
				(rs, i) -> new Move(rs.getString(1), rs.getInt(2), rs.getString(3),
						staffNames.of(rs.getObject(4, UUID.class)), rs.getObject(5, OffsetDateTime.class)),
				wardId, medicineId);
	}

	/**
	 * The pharmacy sends units to a ward. They come off the shelf, oldest expiry first.
	 */
	@Transactional
	public List<Line> issue(UUID wardId, Issue in, UUID pharmacist) {
		String wardName = ward(wardId);
		List<Integer> shelf = jdbc.queryForList("SELECT in_stock FROM medicine WHERE id = ? AND active FOR UPDATE",
				Integer.class, in.medicineId());
		if (shelf.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That medicine is not on our list.");
		}
		int usable = shelf.get(0) - batches.expiredLeft(in.medicineId());
		if (in.quantity() > usable) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Only " + Math.max(usable, 0) + " in date on the shelf. Nothing was sent.");
		}
		batches.take(in.medicineId(), in.quantity());
		OffsetDateTime now = OffsetDateTime.now(clock);
		jdbc.update("UPDATE medicine SET in_stock = in_stock - ? WHERE id = ?", in.quantity(), in.medicineId());
		jdbc.update("""
				INSERT INTO stock_movement (medicine_id, change, reason, done_by, done_at, note)
				VALUES (?, ?, 'TO_WARD', ?, ?, ?)
				""", in.medicineId(), -in.quantity(), pharmacist, now, "To " + wardName);
		change(wardId, in.medicineId(), in.quantity(), "ISSUED", null, null, pharmacist, now);
		return cupboard(wardId);
	}

	/**
	 * A nurse or pharmacist counts what is in the cupboard. The difference is kept with
	 * the count.
	 */
	@Transactional
	public List<Line> count(UUID wardId, UUID medicineId, Count in, UUID by) {
		ward(wardId);
		List<Integer> now = jdbc.queryForList(
				"SELECT on_hand FROM ward_stock WHERE ward_id = ? AND medicine_id = ? FOR UPDATE", Integer.class,
				wardId, medicineId);
		if (now.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This medicine is not kept on this ward.");
		}
		OffsetDateTime at = OffsetDateTime.now(clock);
		int diff = in.count() - now.get(0);
		String note = in.note() == null || in.note().isBlank() ? null : in.note().trim();
		if (diff != 0 || note != null) {
			jdbc.update("""
					INSERT INTO ward_stock_move (id, ward_id, medicine_id, change, reason, note, done_by, done_at)
					VALUES (?, ?, ?, ?, 'COUNTED', ?, ?, ?)
					""", UUID.randomUUID(), wardId, medicineId, diff, note, by, at);
		}
		jdbc.update(
				"UPDATE ward_stock SET on_hand = ?, counted_by = ?, counted_at = ? WHERE ward_id = ? AND medicine_id = ?",
				in.count(), by, at, wardId, medicineId);
		return cupboard(wardId);
	}

	/** A dose was given on the ward: its units come out of that ward's cupboard. */
	public void given(UUID wardId, UUID medicineId, int units, UUID doseId, UUID nurse) {
		change(wardId, medicineId, -units, "GIVEN", doseId, null, nurse, OffsetDateTime.now(clock));
	}

	private void change(UUID wardId, UUID medicineId, int change, String reason, UUID doseId, String note, UUID by,
			OffsetDateTime at) {
		jdbc.update("""
				INSERT INTO ward_stock (ward_id, medicine_id, on_hand) VALUES (?, ?, ?)
				ON CONFLICT (ward_id, medicine_id) DO UPDATE SET on_hand = ward_stock.on_hand + EXCLUDED.on_hand
				""", wardId, medicineId, change);
		jdbc.update("""
				INSERT INTO ward_stock_move (id, ward_id, medicine_id, change, reason, dose_id, note, done_by, done_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				""", UUID.randomUUID(), wardId, medicineId, change, reason, doseId, note, by, at);
	}

	private String ward(UUID wardId) {
		List<String> name = jdbc.queryForList("SELECT name FROM ward WHERE id = ?", String.class, wardId);
		if (name.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that ward.");
		}
		return name.get(0);
	}

}
