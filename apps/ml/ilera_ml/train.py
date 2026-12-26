"""Trains the missed-booking model, compares it with today's counting rule, and records the run in MLflow.

    uv run python -m ilera_ml.train --source research    # the de-identified copy
    uv run python -m ilera_ml.train --source synthetic   # made-up bookings, for development

A new version is registered as "missed-ml" and given the alias "shadow": the API then asks it
quietly next to the rule, and staff never see its answers. Nothing here makes a model live.
"""

from __future__ import annotations

import argparse
import os
from dataclasses import dataclass

import mlflow
import numpy as np
import pandas as pd
from mlflow.models import infer_signature
from mlflow.tracking import MlflowClient
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from . import data
from .features import CATEGORICAL, COLUMNS, FEATURE_VERSION, NUMERIC, rule_chance, training_rows

MODEL_NAME = "missed-ml"
EXPERIMENT = "missed-appointments"
MIN_ROWS = 200  # fewer bookings than this and the numbers say nothing


@dataclass
class Result:
    rows: int
    test_rows: int
    brier: float
    rule_brier: float
    auc: float | None
    version: str | None


def pipeline() -> Pipeline:
    return Pipeline(
        [
            (
                "prep",
                ColumnTransformer(
                    [
                        ("num", Pipeline([("fill", SimpleImputer(strategy="median")), ("scale", StandardScaler())]), NUMERIC),
                        ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
                    ]
                ),
            ),
            ("model", LogisticRegression(C=1.0, max_iter=1000)),
        ]
    )


def split_by_time(rows: pd.DataFrame, test_share: float = 0.2) -> tuple[pd.DataFrame, pd.DataFrame]:
    """The latest bookings are the test set, as they would be in real use."""
    rows = rows.sort_values("day").reset_index(drop=True)
    cut = int(len(rows) * (1 - test_share))
    return rows.iloc[:cut], rows.iloc[cut:]


def train(appointments: pd.DataFrame, patients: pd.DataFrame, source: str, register: bool = True) -> Result:
    rows = training_rows(appointments, patients)
    if len(rows) < MIN_ROWS:
        raise SystemExit(f"Only {len(rows)} finished bookings in the {source} data; at least {MIN_ROWS} are needed.")
    train_rows, test_rows = split_by_time(rows)
    if train_rows["missed"].nunique() < 2:
        raise SystemExit("The training bookings are all kept or all missed; there is nothing to learn.")

    model = pipeline().fit(train_rows[COLUMNS], train_rows["missed"])
    guess = model.predict_proba(test_rows[COLUMNS])[:, 1]
    usual = float(train_rows["missed"].mean())
    rule = rule_chance(test_rows["missed_before"], test_rows["kept_before"], usual)
    brier = float(brier_score_loss(test_rows["missed"], guess))
    rule_brier = float(brier_score_loss(test_rows["missed"], rule))
    auc = float(roc_auc_score(test_rows["missed"], guess)) if test_rows["missed"].nunique() == 2 else None

    mlflow.set_experiment(EXPERIMENT)
    with mlflow.start_run() as run:
        mlflow.set_tags({"data": source, "features": FEATURE_VERSION, "purpose": "shadow"})
        mlflow.log_params({"model": "logistic_regression", "C": 1.0, "rows": len(rows), "test_share": 0.2})
        metrics = {"brier": brier, "rule_brier": rule_brier, "usual_rate": usual, "test_rows": len(test_rows)}
        if auc is not None:
            metrics["auc"] = auc
        mlflow.log_metrics(metrics)
        sample = train_rows[COLUMNS].head(5)
        mlflow.sklearn.log_model(
            model, name="model", signature=infer_signature(sample, model.predict_proba(sample)[:, 1]), input_example=sample,
            skops_trusted_types=["numpy.dtype"],  # skops refuses any type not listed; numpy dtypes are plain data
        )
        version = None
        if register:
            mv = mlflow.register_model(f"runs:/{run.info.run_id}/model", MODEL_NAME, tags={"data": source})
            client = MlflowClient()
            client.set_model_version_tag(MODEL_NAME, mv.version, "brier", f"{brier:.4f}")
            client.set_model_version_tag(MODEL_NAME, mv.version, "rule_brier", f"{rule_brier:.4f}")
            client.set_registered_model_alias(MODEL_NAME, "shadow", mv.version)
            version = str(mv.version)
    return Result(len(rows), len(test_rows), brier, rule_brier, auc, version)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", choices=["research", "synthetic"], required=True)
    parser.add_argument("--no-register", action="store_true", help="record the run but do not make it the shadow model")
    args = parser.parse_args()
    mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db"))
    appointments, patients = data.from_research() if args.source == "research" else data.synthetic()
    r = train(appointments, patients, args.source, register=not args.no_register)
    better = "better than" if r.brier < r.rule_brier else "not better than"
    print(f"Trained on {r.rows} bookings ({args.source}); tested on the latest {r.test_rows}.")
    print(f"Brier {r.brier:.4f} against the rule's {r.rule_brier:.4f}: {better} the rule." + (f" AUC {r.auc:.3f}." if r.auc else ""))
    if r.version:
        print(f"Registered {MODEL_NAME} version {r.version} as the shadow model. Staff never see its answers.")
    if args.source == "synthetic":
        print("Made-up data: these numbers say nothing about real patients.")


if __name__ == "__main__":
    main()
