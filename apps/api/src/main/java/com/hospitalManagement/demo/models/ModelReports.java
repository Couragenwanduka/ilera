package com.hospitalManagement.demo.models;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * How each model has done so far, from the prediction log. Plain numbers for the admin.
 */
@Service
public class ModelReports {

	private final JdbcTemplate jdbc;

	public ModelReports(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public record Line(String label, String value) {
	}

	public record Report(ModelCards.Card card, long logged, long measured, List<Line> lines) {
	}

	@Transactional(readOnly = true)
	public List<Report> all() {
		return ModelCards.ALL.stream().map(this::report).toList();
	}

	private Report report(ModelCards.Card c) {
		long logged = count("SELECT count(*) FROM prediction WHERE model = ? AND (? = '*' OR version = ?)", c);
		long measured = count(
				"SELECT count(*) FROM prediction WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL",
				c);
		List<Line> lines = switch (c.model()) {
			case "news2" -> news2(c);
			case "missed" -> missed(c);
			case "missed-ml" -> withRule(missed(c), c);
			case "deterioration-ml" -> deterioration(c);
			case "beds" -> beds(c);
			case "stock" -> stock(c);
			default -> List.of();
		};
		return new Report(c, logged, measured, lines);
	}

	/** Admitted within 2 days, by band. */
	private List<Line> news2(ModelCards.Card c) {
		List<Line> out = new ArrayList<>();
		jdbc.query("""
				SELECT output->>'band' AS band, count(*) AS n, sum(outcome) AS admitted
				FROM prediction WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL
				GROUP BY 1 ORDER BY 1
				""", rs -> {
			long n = rs.getLong("n");
			long admitted = rs.getLong("admitted");
			out.add(new Line(band(rs.getString("band")),
					admitted + " of " + n + " admitted within 2 days (" + percent((double) admitted / n) + ")"));
		}, c.model(), c.version(), c.version());
		return out;
	}

	/**
	 * Brier score on each booking's last guess before the day, and how the reminder list
	 * did.
	 */
	private List<Line> missed(ModelCards.Card c) {
		List<Line> out = new ArrayList<>();
		jdbc.query(
				"""
						WITH last AS (
						    SELECT DISTINCT ON (subject_id) score, outcome, (output->>'remind')::boolean AS remind
						    FROM prediction
						    WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL AND made_on < target_date
						    ORDER BY subject_id, made_on DESC)
						SELECT count(*) AS n,
						       avg(power(score - outcome, 2)) FILTER (WHERE score IS NOT NULL) AS brier,
						       count(*) FILTER (WHERE score IS NOT NULL) AS scored,
						       avg(outcome) AS rate,
						       count(*) FILTER (WHERE remind) AS flagged, sum(outcome) FILTER (WHERE remind) AS flagged_missed,
						       count(*) FILTER (WHERE NOT remind) AS other, sum(outcome) FILTER (WHERE NOT remind) AS other_missed
						FROM last
						""",
				rs -> {
					long n = rs.getLong("n");
					if (n == 0) {
						return;
					}
					out.add(new Line("Bookings measured", n + ", " + percent(rs.getDouble("rate")) + " missed"));
					if (rs.getLong("scored") > 0) {
						out.add(new Line("Brier score", String.format(Locale.ROOT, "%.3f on %d with a chance",
								rs.getDouble("brier"), rs.getLong("scored"))));
					}
					out.add(new Line("On the reminder list",
							share(rs.getLong("flagged_missed"), rs.getLong("flagged"))));
					out.add(new Line("Not on the list", share(rs.getLong("other_missed"), rs.getLong("other"))));
				}, c.model(), c.version(), c.version());
		return out;
	}

	/**
	 * The counting rule's Brier score on exactly the bookings the trained model was
	 * measured on.
	 */
	private List<Line> withRule(List<Line> lines, ModelCards.Card c) {
		List<Line> out = new ArrayList<>(lines);
		jdbc.query("""
				WITH ml AS (
				    SELECT DISTINCT ON (subject_id) subject_id, made_on, score, outcome
				    FROM prediction
				    WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL AND made_on < target_date
				    ORDER BY subject_id, made_on DESC)
				SELECT count(*) AS n, avg(power(ml.score - ml.outcome, 2)) AS ml_brier,
				       avg(power(r.score - r.outcome, 2)) AS rule_brier
				FROM ml JOIN prediction r ON r.model = 'missed' AND r.subject_id = ml.subject_id
				     AND r.made_on = ml.made_on AND r.score IS NOT NULL
				""", rs -> {
			long n = rs.getLong("n");
			if (n > 0) {
				out.add(new Line("Against the rule", String.format(Locale.ROOT,
						"Brier %.3f for the model, %.3f for the rule, on the same %d bookings (lower is better)",
						rs.getDouble("ml_brier"), rs.getDouble("rule_brier"), n)));
			}
		}, c.model(), c.version(), c.version());
		return out;
	}

	/**
	 * Average chance given to readings that were followed by admission, and NEWS2 on the
	 * same readings.
	 */
	private List<Line> deterioration(ModelCards.Card c) {
		List<Line> out = new ArrayList<>();
		jdbc.query(
				"""
						SELECT count(*) AS n, sum(ml.outcome) AS admitted,
						       avg(power(ml.score - ml.outcome, 2)) AS brier,
						       avg(ml.score) FILTER (WHERE ml.outcome = 1) AS chance_admitted,
						       avg(ml.score) FILTER (WHERE ml.outcome = 0) AS chance_other,
						       count(*) FILTER (WHERE ml.outcome = 1 AND r.output->>'band' IN ('MEDIUM', 'HIGH')) AS news2_caught
						FROM prediction ml
						LEFT JOIN prediction r ON r.model = 'news2' AND r.subject_id = ml.subject_id
						WHERE ml.model = ? AND (? = '*' OR ml.version = ?) AND ml.outcome IS NOT NULL
						""",
				rs -> {
					long n = rs.getLong("n");
					if (n == 0) {
						return;
					}
					long admitted = rs.getLong("admitted");
					out.add(new Line("Readings measured", n + ", " + admitted + " followed by admission"));
					out.add(new Line("Brier score", String.format(Locale.ROOT, "%.3f", rs.getDouble("brier"))));
					if (admitted > 0 && admitted < n) {
						out.add(new Line("Average chance given",
								String.format(Locale.ROOT, "%s before an admission, %s otherwise",
										percent(rs.getDouble("chance_admitted")),
										percent(rs.getDouble("chance_other")))));
						out.add(new Line("NEWS2 on the same readings", rs.getLong("news2_caught") + " of " + admitted
								+ " admissions had a medium or high score"));
					}
				}, c.model(), c.version(), c.version());
		return out;
	}

	/** Average miss in beds, by how far ahead. */
	private List<Line> beds(ModelCards.Card c) {
		List<Line> out = new ArrayList<>();
		jdbc.query("""
				SELECT target_date - made_on AS ahead, count(*) AS n, avg(abs(score - outcome)) AS mae,
				       avg(score - outcome) AS bias
				FROM prediction WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL
				GROUP BY 1 ORDER BY 1
				""", rs -> {
			int ahead = rs.getInt("ahead");
			out.add(new Line(ahead == 0 ? "Same day" : ahead + (ahead == 1 ? " day ahead" : " days ahead"),
					String.format(Locale.ROOT, "off by %.1f beds on average (%s), %d nights", rs.getDouble("mae"),
							rs.getDouble("bias") < 0 ? "guessed low" : "guessed high or right", rs.getLong("n"))));
		}, c.model(), c.version(), c.version());
		return out;
	}

	/** Average miss in units, against the average actually used. */
	private List<Line> stock(ModelCards.Card c) {
		List<Line> out = new ArrayList<>();
		jdbc.query("""
				SELECT count(*) AS n, avg(abs(score - outcome)) AS mae, avg(outcome) AS used
				FROM prediction WHERE model = ? AND (? = '*' OR version = ?) AND outcome IS NOT NULL
				""", rs -> {
			long n = rs.getLong("n");
			if (n > 0) {
				out.add(new Line("Weeks measured", String.valueOf(n)));
				out.add(new Line("Average miss", String.format(Locale.ROOT, "%.0f units a week, against %.0f used",
						rs.getDouble("mae"), rs.getDouble("used"))));
			}
		}, c.model(), c.version(), c.version());
		return out;
	}

	private long count(String sql, ModelCards.Card c) {
		Long n = jdbc.queryForObject(sql, Long.class, c.model(), c.version(), c.version());
		return n == null ? 0 : n;
	}

	private static String band(String b) {
		return b == null ? "No band" : switch (b) {
			case "HIGH" -> "High";
			case "MEDIUM" -> "Medium";
			case "LOW_MEDIUM" -> "One reading at 3";
			default -> "Low";
		};
	}

	private static String share(long part, long of) {
		return of == 0 ? "none" : part + " of " + of + " missed (" + percent((double) part / of) + ")";
	}

	private static String percent(double x) {
		return Math.round(x * 100) + "%";
	}

}
