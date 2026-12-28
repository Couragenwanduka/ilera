"""The model service. The API sends features with no ids or names; the service sends back chances.

    uv run uvicorn ilera_ml.service:app --host 127.0.0.1 --port 8090

Every call except /health needs the header X-Ml-Secret, the same value as the API's ML_SECRET.
"""

from __future__ import annotations

import hmac
import os
import threading
from contextlib import asynccontextmanager
from typing import Literal

import mlflow
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from mlflow.tracking import MlflowClient
from pydantic import BaseModel, Field

from . import deterioration, speech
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


class Reading(BaseModel):
    resp_rate: int | None = Field(default=None, ge=0, le=80)
    spo2: int | None = Field(default=None, ge=0, le=100)
    on_oxygen: bool | None = None
    systolic: int | None = Field(default=None, ge=0, le=300)
    diastolic: int | None = Field(default=None, ge=0, le=200)
    pulse: int | None = Field(default=None, ge=0, le=250)
    temperature: float | None = Field(default=None, ge=25, le=45)
    consciousness: Literal["ALERT", "NEW_CONFUSION", "VOICE", "PAIN", "UNRESPONSIVE"] | None = None
    age_band: str | None = Field(default=None, max_length=8)
    gender: str | None = Field(default=None, max_length=10)


class DeteriorationRequest(BaseModel):
    rows: list[Reading] = Field(max_length=MAX_ROWS)


class Loaded:
    """One model's current shadow version, swapped in whole on reload."""

    def __init__(self, name: str, features: str, metrics: dict[str, str]) -> None:
        self.name, self.features, self.metrics = name, features, metrics
        self.lock = threading.Lock()
        self.model = None
        self.info: dict | None = None
        self.error: str | None = None

    def load(self) -> None:
        try:
            mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db"))
            mv = MlflowClient().get_model_version_by_alias(self.name, "shadow")
            model = mlflow.sklearn.load_model(f"models:/{self.name}@shadow")
            info = {
                "model": self.name,
                "version": str(mv.version),
                "mode": "SHADOW",
                "data": mv.tags.get("data", "unknown"),
                "features": self.features,
                **{key: _float(mv.tags.get(tag)) for key, tag in self.metrics.items()},
            }
            with self.lock:
                self.model, self.info, self.error = model, info, None
        except Exception as e:  # no model trained yet, or MLflow unreachable
            with self.lock:
                self.model, self.info, self.error = None, None, f"No shadow model loaded: {type(e).__name__}"

    def current(self):
        with self.lock:
            if self.model is None or self.info is None:
                raise HTTPException(503, self.error or "No shadow model loaded.")
            return self.model, self.info


def _float(v: str | None) -> float | None:
    return float(v) if v else None


missed = Loaded(MODEL_NAME, FEATURE_VERSION, {"brier": "brier", "ruleBrier": "rule_brier"})
worse = Loaded(deterioration.MODEL_NAME, deterioration.FEATURE_VERSION, {"auc": "auc", "brier": "brier", "news2Auc": "news2_auc", "testAdmitted": "test_admitted"})
# Kept for older callers and tests.
loaded = missed


def load_all() -> None:
    missed.load()
    worse.load()


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_all()
    yield


app = FastAPI(title="Ìlera models", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


def check_secret(x_ml_secret: str | None = Header(default=None)) -> None:
    secret = os.environ.get("ML_SECRET", "")
    if len(secret) < 16:
        raise HTTPException(503, "ML_SECRET is not set on the model service.")
    if not x_ml_secret or not hmac.compare_digest(x_ml_secret, secret):
        raise HTTPException(401, "Wrong or missing X-Ml-Secret.")


def _status() -> dict:
    return {"missed": missed.info, "deterioration": worse.info, "error": missed.error or worse.error}


@app.get("/health")
def health() -> dict:
    return {"ok": True, "model": missed.info is not None, "deterioration": worse.info is not None}


@app.get("/models", dependencies=[Depends(check_secret)])
def models() -> dict:
    return _status()


@app.post("/reload", dependencies=[Depends(check_secret)])
def reload() -> dict:
    load_all()
    return _status()


@app.post("/predict/missed", dependencies=[Depends(check_secret)])
def predict_missed(req: MissedRequest) -> dict:
    model, info = missed.current()
    if not req.rows:
        return {**info, "scores": []}
    scores = model.predict_proba(frame([r.model_dump() for r in req.rows]))[:, 1]
    return {**info, "scores": [round(float(s), 4) for s in scores]}


@app.post("/predict/deterioration", dependencies=[Depends(check_secret)])
def predict_deterioration(req: DeteriorationRequest) -> dict:
    model, info = worse.current()
    if not req.rows:
        return {**info, "scores": []}
    scores = model.predict_proba(deterioration.frame([r.model_dump() for r in req.rows]))[:, 1]
    return {**info, "scores": [round(float(s), 4) for s in scores]}


@app.post("/transcribe", dependencies=[Depends(check_secret)])
async def transcribe(request: Request) -> dict:
    """Dictated notes to text, English only. The audio is read from memory and not kept."""
    if not request.headers.get("content-type", "").startswith("audio/"):
        raise HTTPException(415, "Send the recording as audio.")
    body = await request.body()
    if not body:
        raise HTTPException(400, "The recording is empty.")
    if len(body) > speech.MAX_BYTES:
        raise HTTPException(413, "That recording is too long. Keep each one under 10 minutes.")
    try:
        text, seconds = speech.whisper(body)
    except speech.NotInstalled as e:
        raise HTTPException(503, str(e)) from e
    except ValueError as e:
        raise HTTPException(413, str(e)) from e
    except Exception as e:  # the decoder rejects audio it cannot read
        raise HTTPException(422, "We could not read that recording. Try again.") from e
    finally:
        del body
    return {"text": text, "seconds": round(seconds, 1), "language": "en"}
