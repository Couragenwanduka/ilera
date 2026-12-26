"""Where training data comes from: the de-identified copy, or made-up bookings for development."""

from __future__ import annotations

import os

import numpy as np
import pandas as pd


NO_SCHEMA = ("The research schema does not exist yet. Start the API once so its migrations run, then build "
             "the de-identified copy from the admin's Models page.")


def from_research(url: str | None = None) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Reads research.patient and research.appointment. Nothing outside the research schema."""
    import psycopg

    url = url or os.environ.get("ML_DATABASE_URL")
    if not url:
        raise SystemExit("ML_DATABASE_URL is not set. See apps/ml/.env.example.")
    try:
        with psycopg.connect(url) as conn:
            patients = pd.read_sql("SELECT pid, age_band, gender FROM research.patient", conn)
            appointments = pd.read_sql(
                "SELECT pid, day, weekday, hour, lead_days, specialty, status FROM research.appointment", conn
            )
    except psycopg.errors.UndefinedTable:
        raise SystemExit(NO_SCHEMA) from None
    return appointments, patients


SPECIALTIES = ["General Practice", "Cardiology", "Paediatrics", "Obstetrics", "Orthopaedics"]
BANDS = ["15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74"]


def synthetic(patients: int = 600, seed: int = 7) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Made-up bookings for testing the pipeline. The pattern is invented here, so a model trained
    on it learns nothing about real patients. Runs trained on it are tagged data=synthetic."""
    rng = np.random.default_rng(seed)
    p_rows, a_rows = [], []
    start = pd.Timestamp("2025-01-06")
    for i in range(patients):
        pid = f"syn{i:05d}"
        band = BANDS[rng.integers(len(BANDS))]
        p_rows.append({"pid": pid, "age_band": band, "gender": rng.choice(["MALE", "FEMALE"])})
        habit = rng.beta(1.2, 6.0)  # each made-up patient's own tendency to miss
        young = band in ("15-19", "20-24", "25-29")
        day = start + pd.Timedelta(days=int(rng.integers(0, 120)))
        for _ in range(int(rng.integers(2, 9))):
            lead = int(rng.choice([0, 1, 2, 3, 5, 7, 10, 14, 21, 28, 42]))
            weekday = int(day.isoweekday())
            hour = int(rng.choice([8, 9, 10, 11, 12, 13, 14, 15, 16]))
            logit = np.log(habit / (1 - habit)) + 0.03 * lead + (0.3 if weekday == 1 else 0) + (0.25 if young else 0)
            logit += 0.2 if hour <= 8 else 0
            missed = rng.random() < 1 / (1 + np.exp(-logit))
            a_rows.append(
                {
                    "pid": pid,
                    "day": day.date(),
                    "weekday": weekday,
                    "hour": hour,
                    "lead_days": lead,
                    "specialty": SPECIALTIES[rng.integers(len(SPECIALTIES))],
                    "status": "MISSED" if missed else "COMPLETED",
                }
            )
            day = day + pd.Timedelta(days=int(rng.integers(14, 90)))
    return pd.DataFrame(a_rows), pd.DataFrame(p_rows)
