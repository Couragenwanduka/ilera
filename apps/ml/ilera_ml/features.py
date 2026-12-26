"""The features of one booking, the same at training time and when the API asks for a guess.

Numbers and categories only: no ids, names, dates or notes ever reach this service.
"""

from __future__ import annotations

import pandas as pd

FEATURE_VERSION = "1"

NUMERIC = ["missed_before", "kept_before", "lead_days", "weekday", "hour"]
CATEGORICAL = ["age_band", "gender", "specialty"]
COLUMNS = NUMERIC + CATEGORICAL

# What a past booking counts as. Cancelled and still-open bookings count as neither.
MISSED = "MISSED"
KEPT = "COMPLETED"


def training_rows(appointments: pd.DataFrame, patients: pd.DataFrame) -> pd.DataFrame:
    """One row per booking that ended kept or missed, with what was known before its day.

    appointments: pid, day, weekday, hour, lead_days, specialty, status (research.appointment)
    patients: pid, age_band, gender (research.patient)
    """
    a = appointments.merge(patients, on="pid", how="inner").sort_values(["pid", "day"]).reset_index(drop=True)
    missed_before, kept_before = [], []
    for _, group in a.groupby("pid", sort=False):
        days = group["day"].tolist()
        statuses = group["status"].tolist()
        for i, day in enumerate(days):
            earlier = [s for d, s in zip(days, statuses) if d < day]
            missed_before.append(sum(s == MISSED for s in earlier))
            kept_before.append(sum(s == KEPT for s in earlier))
    a["missed_before"] = missed_before
    a["kept_before"] = kept_before
    a = a[a["status"].isin([MISSED, KEPT])].copy()
    a["missed"] = (a["status"] == MISSED).astype(int)
    return a[["day", *COLUMNS, "missed"]].reset_index(drop=True)


def frame(rows: list[dict]) -> pd.DataFrame:
    """Rows from the API into a frame with every column, missing values as None."""
    df = pd.DataFrame(rows, columns=COLUMNS)
    for c in NUMERIC:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    for c in CATEGORICAL:
        df[c] = df[c].astype(object).where(df[c].notna(), "unknown")
    return df


def rule_chance(missed: pd.Series, kept: pd.Series, usual: float, weight: float = 2.0) -> pd.Series:
    """The counting rule staff see today (ForecastService.chance), for comparison."""
    return (missed + weight * usual) / (missed + kept + weight)
