package com.hospitalManagement.demo.operations;

import java.time.Clock;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.config.ClockConfig;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The pharmacy window's hours, kept by a pharmacist and shown in the staff menu. */
@Service
public class PharmacyWindowService {

	private static final String HHMM = "([01]\\d|2[0-3]):[0-5]\\d";

	/** What the menu shows. open is worked out now, in Lagos. */
	public record Window(String place, String opens, String closes, String nightCover, boolean open) {
	}

	public record NewWindow(@NotBlank @Size(max = 80) String place, @NotNull @Pattern(regexp = HHMM) String opens,
			@NotNull @Pattern(regexp = HHMM) String closes, @Size(max = 120) String nightCover) {
	}

	private final JdbcTemplate jdbc;

	private final Clock clock;

	public PharmacyWindowService(JdbcTemplate jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public Optional<Window> get() {
		List<Window> rows = jdbc.query("SELECT place, opens, closes, night_cover FROM pharmacy_window WHERE id = 1",
				(rs, i) -> window(rs.getString(1), rs.getObject(2, LocalTime.class), rs.getObject(3, LocalTime.class),
						rs.getString(4)));
		return rows.stream().findFirst();
	}

	public Window set(NewWindow in, UUID by) {
		LocalTime opens = LocalTime.parse(in.opens());
		LocalTime closes = LocalTime.parse(in.closes());
		if (opens.equals(closes)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Opening and closing can't be the same time.");
		}
		String cover = in.nightCover() == null || in.nightCover().isBlank() ? null : in.nightCover().trim();
		jdbc.update(
				"""
						INSERT INTO pharmacy_window (id, place, opens, closes, night_cover, set_by, set_at) VALUES (1, ?, ?, ?, ?, ?, ?)
						ON CONFLICT (id) DO UPDATE SET place = EXCLUDED.place, opens = EXCLUDED.opens, closes = EXCLUDED.closes,
						    night_cover = EXCLUDED.night_cover, set_by = EXCLUDED.set_by, set_at = EXCLUDED.set_at
						""",
				in.place().trim(), opens, closes, cover, by, OffsetDateTime.now(clock));
		return window(in.place().trim(), opens, closes, cover);
	}

	private Window window(String place, LocalTime opens, LocalTime closes, String cover) {
		LocalTime now = LocalTime.now(clock.withZone(ClockConfig.LAGOS));
		// Closing before opening means open overnight, e.g. 20:00 to 08:00.
		boolean open = opens.isBefore(closes) ? !now.isBefore(opens) && now.isBefore(closes)
				: !now.isBefore(opens) || now.isBefore(closes);
		return new Window(place, opens.toString(), closes.toString(), cover, open);
	}

}
