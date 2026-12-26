"""The deterioration model: from one set of vitals, the chance the patient is admitted to a ward
within 2 days. The same outcome the NEWS2 rule is measured against, so the two can be compared.

    uv run python -m ilera_ml.deterioration --source research          # the de-identified copy
    uv run python -m ilera_ml.deterioration --source synthea --dir D   # Synthea CSV output

Synthea's patients are made up and their admissions come from disease modules, not from their vitals,
so a model trained on them only tests the setup. Such runs are tagged data=synthea.
A new version becomes the "shadow" model. Nothing here makes a model live.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

import mlflow
import numpy as np
import pandas as pd
from mlflow.models import infer_signature
from mlflow.tracking import MlflowClient
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score

MODEL_NAME = "deterioration-ml"
EXPERIMENT = "deterioration"
FEATURE_VERSION = "1"
MIN_ROWS = 500
MIN_ADMITTED = 30

# Numbers only; anything unknown is NaN, which the model handles itself.
COLUMNS = ["resp_rate", "spo2", "on_oxygen", "systolic", "diastolic", "pulse", "temperature", "confused", "age", "male"]


def age_from_band(band: str | None) -> float:
    """"35-39" -> 37.0, "90+" -> 92.0, unknown -> NaN."""
    if not band or not isinstance(band, str):
        return np.nan
    if band.endswith("+"):
        return float(band[:-1]) + 2
    lo, hi = band.split("-")
    return (float(lo) + float(hi)) / 2


def band(age: float) -> str:
    """The same 5-year bands as the de-identified copy."""
    if age >= 90:
        return "90+"
    lo = int(age) // 5 * 5
    return f"{lo}-{lo + 4}"


def frame(rows: list[dict]) -> pd.DataFrame:
    """Readings from the API (or the research copy) into model columns."""
    df = pd.DataFrame(rows)
    out = pd.DataFrame(index=df.index)
    for c in ["resp_rate", "spo2", "systolic", "diastolic", "pulse", "temperature"]:
        out[c] = pd.to_numeric(df.get(c), errors="coerce")
    out["on_oxygen"] = df.get("on_oxygen").map({True: 1.0, False: 0.0}) if "on_oxygen" in df else np.nan
    if "consciousness" in df:
        out["confused"] = df["consciousness"].map(lambda c: np.nan if c is None or c != c else float(c != "ALERT"))
    else:
        out["confused"] = np.nan
    out["age"] = df.get("age_band").map(age_from_band) if "age_band" in df else np.nan
    out["male"] = df.get("gender").map({"MALE": 1.0, "FEMALE": 0.0}) if "gender" in df else np.nan
    return out[COLUMNS].astype(float)


# ---- Data ----------------------------------------------------------------------------------

LOINC = {
    "8480-6": "systolic",
    "8462-4": "diastolic",
    "8867-4": "pulse",
    "9279-1": "resp_rate",
    "8310-5": "temperature",
    "2708-6": "spo2",
    "59408-5": "spo2",
}


def from_synthea(directory: str | Path) -> pd.DataFrame:
    """One row per adult visit with vitals, labelled by an inpatient stay starting within 2 days.
    Reads only ids, birth dates, gender, vital observations and visit types: Synthea's made-up
    names and numbers are never loaded."""
    d = Path(directory)
    patients = pd.read_csv(d / "patients.csv", usecols=["Id", "BIRTHDATE", "GENDER"])
    enc = pd.read_csv(d / "encounters.csv", usecols=["Id", "START", "PATIENT", "ENCOUNTERCLASS"])
    obs = pd.read_csv(d / "observations.csv", usecols=["DATE", "PATIENT", "ENCOUNTER", "CODE", "VALUE"], dtype=str)
    obs = obs[obs["CODE"].isin(LOINC)].copy()
    obs["name"] = obs["CODE"].map(LOINC)
    obs["VALUE"] = pd.to_numeric(obs["VALUE"], errors="coerce")
    readings = obs.pivot_table(index=["PATIENT", "ENCOUNTER", "DATE"], columns="name", values="VALUE", aggfunc="first")
    readings = readings.reset_index()
    for c in set(LOINC.values()):
        if c not in readings:
            readings[c] = np.nan
    readings = readings.dropna(subset=["systolic", "pulse", "resp_rate"], how="all")
    readings["at"] = pd.to_datetime(readings["DATE"], utc=True)

    stays = enc[enc["ENCOUNTERCLASS"] == "inpatient"].copy()
    stays["start"] = pd.to_datetime(stays["START"], utc=True)
    by_patient = {p: np.sort(g["start"].values) for p, g in stays.groupby("PATIENT")}
    own = dict(zip(enc["Id"], enc["ENCOUNTERCLASS"]))

    def admitted(row) -> int:
        starts = by_patient.get(row["PATIENT"])
        if starts is None or own.get(row["ENCOUNTER"]) == "inpatient":
            return 0
        t = row["at"].to_datetime64()
        i = np.searchsorted(starts, t, side="right")
        return int(i < len(starts) and starts[i] <= t + np.timedelta64(2, "D"))

    readings["admitted"] = readings.apply(admitted, axis=1)
    readings = readings[readings["ENCOUNTER"].map(own) != "inpatient"]
    p = patients.set_index("Id")
    born = pd.to_datetime(readings["PATIENT"].map(p["BIRTHDATE"]), utc=True)
    age = (readings["at"] - born).dt.days / 365.25
    readings = readings[age >= 16].copy()
    readings["age_band"] = age[age >= 16].map(band)
    readings["gender"] = readings["PATIENT"].map(p["GENDER"]).map({"M": "MALE", "F": "FEMALE"})
    readings["day"] = readings["at"].dt.date
    return readings[["day", "systolic", "diastolic", "pulse", "resp_rate", "temperature", "spo2", "age_band", "gender", "admitted"]]


def from_research(url: str | None = None) -> pd.DataFrame:
    """Reads research.vitals and research.patient. Nothing outside the research schema."""
    import psycopg

    url = url or os.environ.get("ML_DATABASE_URL")
    if not url:
        raise SystemExit("ML_DATABASE_URL is not set. See apps/ml/.env.example.")
    from .data import NO_SCHEMA

    try:
        conn = psycopg.connect(url)
    except psycopg.OperationalError as e:
        raise SystemExit(f"Could not reach the database: {e.__class__.__name__}") from None
    try:
        with conn:
            return pd.read_sql(
                """SELECT v.taken_on AS day, v.systolic, v.diastolic, v.pulse, v.resp_rate, v.temperature, v.spo2,
                          v.on_oxygen, v.consciousness, v.news2, p.age_band, p.gender,
                          v.admitted_within_2_days::int AS admitted
                   FROM research.vitals v JOIN research.patient p USING (pid)""",
                conn,
            )
    except psycopg.errors.UndefinedTable:
        raise SystemExit(NO_SCHEMA) from None


# ---- Training ------------------------------------------------------------------------------


def train(readings: pd.DataFrame, source: str, register: bool = True) -> dict:
    readings = readings.sort_values("day").reset_index(drop=True)
    admitted = int(readings["admitted"].sum())
    if len(readings) < MIN_ROWS or admitted < MIN_ADMITTED:
        raise SystemExit(
            f"Only {len(readings)} readings and {admitted} admissions in the {source} data; "
            f"at least {MIN_ROWS} and {MIN_ADMITTED} are needed."
        )
    cut = int(len(readings) * 0.8)
    tr, te = readings.iloc[:cut], readings.iloc[cut:]
    X_tr, X_te = frame(tr.to_dict("records")), frame(te.to_dict("records"))
    model = HistGradientBoostingClassifier(max_iter=200, learning_rate=0.05, max_leaf_nodes=15, random_state=0)
    model.fit(X_tr, tr["admitted"])
    guess = model.predict_proba(X_te)[:, 1]

    m: dict[str, float] = {
        "rows": float(len(readings)),
        "test_rows": float(len(te)),
        "test_admitted": float(te["admitted"].sum()),
        "admitted_rate": float(readings["admitted"].mean()),
        "brier": float(brier_score_loss(te["admitted"], guess)),
    }
    if te["admitted"].nunique() == 2:
        m["auc"] = float(roc_auc_score(te["admitted"], guess))
        m["avg_precision"] = float(average_precision_score(te["admitted"], guess))
        if "news2" in te and te["news2"].notna().any():
            scored = te[te["news2"].notna()]
            if scored["admitted"].nunique() == 2:
                m["news2_auc"] = float(roc_auc_score(scored["admitted"], scored["news2"]))

    mlflow.set_experiment(EXPERIMENT)
    version = None
    with mlflow.start_run() as run:
        mlflow.set_tags({"data": source, "features": FEATURE_VERSION, "purpose": "shadow"})
        mlflow.log_params({"model": "hist_gradient_boosting", "max_iter": 200, "learning_rate": 0.05, "test_share": 0.2})
        mlflow.log_metrics(m)
        sample = X_tr.head(5)
        mlflow.sklearn.log_model(
            model,
            name="model",
            signature=infer_signature(sample, model.predict_proba(sample)[:, 1]),
            input_example=sample,
            # skops refuses unlisted types. TreePredictor is trusted only because these files are written by
            # this training run alone and kept on the hospital's own disk; never load a model from elsewhere.
            skops_trusted_types=["numpy.dtype", "sklearn.ensemble._hist_gradient_boosting.predictor.TreePredictor"],
        )
        if register:
            mv = mlflow.register_model(f"runs:/{run.info.run_id}/model", MODEL_NAME, tags={"data": source})
            client = MlflowClient()
            for k in ("auc", "brier", "news2_auc", "test_admitted"):
                if k in m:
                    client.set_model_version_tag(MODEL_NAME, mv.version, k, f"{m[k]:.4f}")
            client.set_registered_model_alias(MODEL_NAME, "shadow", mv.version)
            version = str(mv.version)
    return {**m, "version": version}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", choices=["research", "synthea"], required=True)
    parser.add_argument("--dir", default=".synthea/out/csv", help="Synthea's CSV folder (with --source synthea)")
    parser.add_argument("--no-register", action="store_true")
    args = parser.parse_args()
    mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db"))
    readings = from_research() if args.source == "research" else from_synthea(args.dir)
    r = train(readings, args.source, register=not args.no_register)
    print(f"Trained on {int(r['rows'])} readings ({args.source}), {r['admitted_rate']:.1%} followed by admission;"
          f" tested on the latest {int(r['test_rows'])}, of which {int(r['test_admitted'])} were admitted.")
    print(f"Brier {r['brier']:.4f}" + (f", AUC {r['auc']:.3f}" if "auc" in r else "")
          + (f" (NEWS2 AUC {r['news2_auc']:.3f} on the same readings)" if "news2_auc" in r else "") + ".")
    if r["test_admitted"] < 30:
        print("Too few admissions in the test readings for these numbers to mean much.")
    if r["version"]:
        print(f"Registered {MODEL_NAME} version {r['version']} as the shadow model. Staff never see its answers.")
    if args.source == "synthea":
        print("Synthea data: made-up patients whose admissions do not follow their vitals; the numbers only test the setup.")


if __name__ == "__main__":
    main()
