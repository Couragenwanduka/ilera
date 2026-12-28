"""Speech to text for dictated notes, with Whisper (faster-whisper) on this server.

English only. The audio arrives in the request body and is read from memory: it is never written
to disk or kept after the answer. The model loads on the first request, not at start-up.

faster-whisper is not installed by default. To turn this on:

    uv add faster-whisper          # then rebuild the image
    WHISPER_MODEL=small.en         # optional; the model downloads once into the data folder

Until then /transcribe answers 503 and the rest of the service is unchanged.
"""

from __future__ import annotations

import io
import os
import threading
from typing import Protocol

MAX_BYTES = 10 * 1024 * 1024  # about 10 minutes of browser (Opus) audio
MAX_SECONDS = 600


class NotInstalled(RuntimeError):
    pass


class Transcriber(Protocol):
    def __call__(self, audio: bytes) -> tuple[str, float]: ...


class Whisper:
    """One model, loaded once and shared; one transcription at a time on CPU."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.model = None

    def _load(self):
        try:
            from faster_whisper import WhisperModel  # type: ignore[import-not-found]
        except ImportError as e:
            raise NotInstalled("Speech to text is not installed on the model service.") from e
        return WhisperModel(
            os.environ.get("WHISPER_MODEL", "small.en"),
            device=os.environ.get("WHISPER_DEVICE", "cpu"),
            compute_type=os.environ.get("WHISPER_COMPUTE", "int8"),
            download_root=os.environ.get("WHISPER_DIR") or None,
        )

    def __call__(self, audio: bytes) -> tuple[str, float]:
        with self.lock:
            if self.model is None:
                self.model = self._load()
            segments, info = self.model.transcribe(
                io.BytesIO(audio), language="en", vad_filter=True, beam_size=5, condition_on_previous_text=False
            )
            if info.duration > MAX_SECONDS:
                raise ValueError("That recording is longer than 10 minutes.")
            text = " ".join(s.text.strip() for s in segments).strip()
            return text, float(info.duration)


whisper: Transcriber = Whisper()
