"""The model service. The API sends features with no ids or names; the service sends back chances.

    uv run uvicorn ilera_ml.service:app --host 127.0.0.1 --port 8090

Every call except /health needs the header X-Ml-Secret, the same value as the API's ML_SECRET.
"""

from __future__ import annotations

import hmac
import os
import threading
from contextlib import asynccontextmanager

import mlflow
from fastapi import Depends, FastAPI, Header, HTTPException
from mlflow.tracking import MlflowClient
from pydantic import BaseModel, Field

from .features import FEATURE_VERSION, frame
from .train import MODEL_NAME

MAX_ROWS = 500


class Booking(BaseModel):
    missed_before: int = Field(ge=0)
    kept_before: int = Field(ge=0)
    lead_days: int | None = None
    weekday: int = Field(ge=1, le=7)
    hour: int = Field(ge=0, le=23)
    age_band: str | None = Field(default=None, max_length=8)
    gender: str | None = Field(default=None, max_length=10)
    specialty: str | None = Field(default=None, max_length=60)


class MissedRequest(BaseModel):
    rows: list[Booking] = Field(max_length=MAX_ROWS)


class Loaded:
    """The current shadow model, swapped in whole on reload."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.model = None
        self.info: dict | None = None
        self.error: str | None = None

    def load(self) -> None:
        try:
            mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db"))
            mv = MlflowClient().get_model_version_by_alias(MODEL_NAME, "shadow")
            model = mlflow.sklearn.load_model(f"models:/{MODEL_NAME}@shadow")
            info = {
                "model": MODEL_NAME,
                "version": str(mv.version),
                "mode": "SHADOW",
                "data": mv.tags.get("data", "unknown"),
                "brier": _float(mv.tags.get("brier")),
                "ruleBrier": _float(mv.tags.get("rule_brier")),
                "features": FEATURE_VERSION,
            }
            with self.lock:
                self.model, self.info, self.error = model, info, None
        except Exception as e:  # no model trained yet, or MLflow unreachable
            with self.lock:
                self.model, self.info, self.error = None, None, f"No shadow model loaded: {type(e).__name__}"


def _float(v: str | None) -> float | None:
    return float(v) if v else None


loaded = Loaded()


@asynccontextmanager
async def lifespan(_: FastAPI):
    loaded.load()
    yield


app = FastAPI(title="Ìlera models", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


def check_secret(x_ml_secret: str | None = Header(default=None)) -> None:
    secret = os.environ.get("ML_SECRET", "")
    if len(secret) < 16:
        raise HTTPException(503, "ML_SECRET is not set on the model service.")
    if not x_ml_secret or not hmac.compare_digest(x_ml_secret, secret):
        raise HTTPException(401, "Wrong or missing X-Ml-Secret.")


@app.get("/health")
def health() -> dict:
    return {"ok": True, "model": loaded.info is not None}


@app.get("/models", dependencies=[Depends(check_secret)])
def models() -> dict:
    return {"missed": loaded.info, "error": loaded.error}


@app.post("/reload", dependencies=[Depends(check_secret)])
def reload() -> dict:
    loaded.load()
    return {"missed": loaded.info, "error": loaded.error}


@app.post("/predict/missed", dependencies=[Depends(check_secret)])
def predict_missed(req: MissedRequest) -> dict:
    with loaded.lock:
        model, info = loaded.model, loaded.info
    if model is None or info is None:
        raise HTTPException(503, loaded.error or "No shadow model loaded.")
    if not req.rows:
        return {**info, "scores": []}
    scores = model.predict_proba(frame([r.model_dump() for r in req.rows]))[:, 1]
    return {**info, "scores": [round(float(s), 4) for s in scores]}
