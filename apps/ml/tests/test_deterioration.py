import datetime as dt

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from ilera_ml import deterioration, service


def test_bands_and_frame():
    assert deterioration.age_from_band("35-39") == 37.0
    assert deterioration.age_from_band("90+") == 92.0
    assert np.isnan(deterioration.age_from_band(None))
    assert deterioration.band(16.2) == "15-19" and deterioration.band(95) == "90+"
    f = deterioration.frame([{"resp_rate": 24, "consciousness": "VOICE", "on_oxygen": True, "gender": "MALE"},
                             {"pulse": 80, "consciousness": "ALERT"}])
    assert list(f.columns) == deterioration.COLUMNS
    assert f.loc[0, "confused"] == 1.0 and f.loc[1, "confused"] == 0.0
    assert f.loc[0, "on_oxygen"] == 1.0 and np.isnan(f.loc[1, "on_oxygen"])
    assert np.isnan(f.loc[1, "spo2"])


def _write_synthea(d):
    """A tiny Synthea-shaped folder: two adults and one child; one adult admitted the next day."""
    pd.DataFrame([
        {"Id": "p1", "BIRTHDATE": "1970-01-01", "GENDER": "M", "FIRST": "Made", "LAST": "Up"},
        {"Id": "p2", "BIRTHDATE": "1980-01-01", "GENDER": "F", "FIRST": "Made", "LAST": "Up"},
        {"Id": "kid", "BIRTHDATE": "2020-01-01", "GENDER": "F", "FIRST": "Made", "LAST": "Up"},
    ]).to_csv(d / "patients.csv", index=False)
    pd.DataFrame([
        {"Id": "e1", "START": "2025-03-01T10:00:00Z", "PATIENT": "p1", "ENCOUNTERCLASS": "emergency"},
        {"Id": "e2", "START": "2025-03-02T09:00:00Z", "PATIENT": "p1", "ENCOUNTERCLASS": "inpatient"},
        {"Id": "e3", "START": "2025-03-01T10:00:00Z", "PATIENT": "p2", "ENCOUNTERCLASS": "wellness"},
        {"Id": "e4", "START": "2025-03-10T10:00:00Z", "PATIENT": "p2", "ENCOUNTERCLASS": "inpatient"},
        {"Id": "e5", "START": "2025-03-01T10:00:00Z", "PATIENT": "kid", "ENCOUNTERCLASS": "wellness"},
    ]).to_csv(d / "encounters.csv", index=False)
    rows = []
    for pat, enc in [("p1", "e1"), ("p2", "e3"), ("kid", "e5"), ("p1", "e2")]:
        for code, value in [("8480-6", 150), ("8867-4", 110), ("9279-1", 24)]:
            rows.append({"DATE": "2025-03-01T10:00:00Z" if enc != "e2" else "2025-03-02T09:00:00Z",
                         "PATIENT": pat, "ENCOUNTER": enc, "CODE": code, "VALUE": value})
    pd.DataFrame(rows).to_csv(d / "observations.csv", index=False)


def test_synthea_readings_are_adults_labelled_by_a_stay_within_two_days(tmp_path):
    _write_synthea(tmp_path)
    r = deterioration.from_synthea(tmp_path)
    assert len(r) == 2  # the child and the reading taken during the stay itself are left out
    assert dict(zip(r["gender"], r["admitted"])) == {"MALE": 1, "FEMALE": 0}  # p2's stay is 9 days later
    assert "FIRST" not in r.columns and "PATIENT" not in r.columns


def test_too_few_admissions_is_refused():
    readings = pd.DataFrame({"day": [dt.date(2025, 1, 1)] * 600, "pulse": 80, "admitted": 0})
    with pytest.raises(SystemExit, match="admissions"):
        deterioration.train(readings, "test", register=False)


def test_trains_and_serves(tmp_path, monkeypatch):
    import mlflow

    rng = np.random.default_rng(1)
    n = 1200
    rr = rng.integers(10, 32, n)
    readings = pd.DataFrame({
        "day": [dt.date(2025, 1, 1) + dt.timedelta(days=int(i // 4)) for i in range(n)],
        "resp_rate": rr, "pulse": rng.integers(55, 130, n), "systolic": rng.integers(85, 170, n),
        "diastolic": rng.integers(50, 100, n), "spo2": rng.integers(88, 100, n), "temperature": 37.0,
        "age_band": "40-44", "gender": "FEMALE",
        "admitted": (rng.random(n) < np.where(rr > 25, 0.5, 0.03)).astype(int),
    })
    uri = f"sqlite:///{tmp_path}/mlflow.db"
    monkeypatch.chdir(tmp_path)
    mlflow.set_tracking_uri(uri)
    r = deterioration.train(readings, "test")
    assert r["version"] == "1" and r["auc"] > 0.7

    monkeypatch.setenv("MLFLOW_TRACKING_URI", uri)
    monkeypatch.setenv("ML_SECRET", "test-secret-0123456789")
    service.load_all()
    client = TestClient(service.app)
    h = {"X-Ml-Secret": "test-secret-0123456789"}
    fast = {"resp_rate": 30, "spo2": 93, "pulse": 120, "consciousness": "ALERT", "age_band": "40-44", "gender": "FEMALE"}
    calm = dict(fast, resp_rate=14, pulse=70)
    out = client.post("/predict/deterioration", json={"rows": [fast, calm]}, headers=h).json()
    assert out["model"] == "deterioration-ml" and out["mode"] == "SHADOW" and out["data"] == "test"
    assert out["scores"][0] > out["scores"][1]
    assert client.post("/predict/deterioration", json={"rows": [dict(fast, consciousness="ASLEEP")]}, headers=h).status_code == 422
    assert client.post("/predict/deterioration", json={"rows": [fast]}).status_code == 401
    assert client.get("/models", headers=h).json()["deterioration"]["version"] == "1"
