import datetime as dt

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from ilera_ml import data, service, train
from ilera_ml.features import COLUMNS, frame, rule_chance, training_rows


def test_counts_only_use_bookings_before_the_day():
    appts = pd.DataFrame(
        [
            {"pid": "a", "day": dt.date(2026, 1, 1), "weekday": 4, "hour": 9, "lead_days": 3, "specialty": "X", "status": "MISSED"},
            {"pid": "a", "day": dt.date(2026, 2, 1), "weekday": 7, "hour": 9, "lead_days": 3, "specialty": "X", "status": "CANCELLED"},
            {"pid": "a", "day": dt.date(2026, 3, 1), "weekday": 7, "hour": 9, "lead_days": 3, "specialty": "X", "status": "COMPLETED"},
            {"pid": "a", "day": dt.date(2026, 4, 1), "weekday": 3, "hour": 9, "lead_days": 3, "specialty": "X", "status": "MISSED"},
        ]
    )
    pats = pd.DataFrame([{"pid": "a", "age_band": "30-34", "gender": "FEMALE"}])
    rows = training_rows(appts, pats)
    assert list(rows["missed"]) == [1, 0, 1]  # the cancelled booking is no label
    assert list(rows["missed_before"]) == [0, 1, 1]
    assert list(rows["kept_before"]) == [0, 0, 1]
    assert "pid" not in rows.columns


def test_rule_matches_the_api():
    # ForecastService.chance(2, 1, 0.14) = (2 + 0.28) / 5 = 0.456
    assert rule_chance(pd.Series([2]), pd.Series([1]), 0.14).iloc[0] == pytest.approx(0.456)


def test_frame_fills_unknown_categories():
    f = frame([{"missed_before": 1, "kept_before": 0, "weekday": 2, "hour": 9}])
    assert list(f.columns) == COLUMNS
    assert f.loc[0, "specialty"] == "unknown"


def test_training_beats_nothing_and_registers_a_shadow_model(tmp_path, monkeypatch):
    import mlflow

    monkeypatch.chdir(tmp_path)
    uri = f"sqlite:///{tmp_path}/mlflow.db"
    mlflow.set_tracking_uri(uri)
    appts, pats = data.synthetic(patients=300)
    r = train.train(appts, pats, "synthetic")
    assert r.version == "1"
    assert 0 < r.brier < 0.25

    monkeypatch.setenv("MLFLOW_TRACKING_URI", uri)
    monkeypatch.setenv("ML_SECRET", "test-secret-0123456789")
    service.loaded.load()
    client = TestClient(service.app)
    row = {"missed_before": 2, "kept_before": 1, "lead_days": 14, "weekday": 1, "hour": 8,
           "age_band": "20-24", "gender": "MALE", "specialty": "Never seen"}
    assert client.post("/predict/missed", json={"rows": [row]}).status_code == 401
    out = client.post("/predict/missed", json={"rows": [row]}, headers={"X-Ml-Secret": "test-secret-0123456789"}).json()
    assert out["version"] == "1" and out["mode"] == "SHADOW" and out["data"] == "synthetic"
    assert 0 < out["scores"][0] < 1
    bad = dict(row, weekday=9)
    assert client.post("/predict/missed", json={"rows": [bad]}, headers={"X-Ml-Secret": "test-secret-0123456789"}).status_code == 422
    assert client.get("/health").json() == {"ok": True, "model": True}


def test_too_little_data_is_refused():
    appts, pats = data.synthetic(patients=10)
    with pytest.raises(SystemExit, match="at least"):
        train.train(appts, pats, "synthetic", register=False)
