from fastapi.testclient import TestClient

from ilera_ml import service, speech

H = {"X-Ml-Secret": "test-secret-0123456789"}


def client(monkeypatch):
    monkeypatch.setenv("ML_SECRET", "test-secret-0123456789")
    return TestClient(service.app)


def test_transcribes_audio_from_memory(monkeypatch):
    heard = []

    def fake(audio: bytes):
        heard.append(audio)
        return "Patient reports chest pain since morning.", 4.2

    monkeypatch.setattr(speech, "whisper", fake)
    c = client(monkeypatch)
    out = c.post("/transcribe", content=b"OggS-fake", headers={**H, "Content-Type": "audio/webm"})
    assert out.status_code == 200
    assert out.json() == {"text": "Patient reports chest pain since morning.", "seconds": 4.2, "language": "en"}
    assert heard == [b"OggS-fake"]


def test_needs_the_secret_and_audio(monkeypatch):
    c = client(monkeypatch)
    assert c.post("/transcribe", content=b"x", headers={"Content-Type": "audio/webm"}).status_code == 401
    assert c.post("/transcribe", content=b"x", headers={**H, "Content-Type": "text/plain"}).status_code == 415
    assert c.post("/transcribe", content=b"", headers={**H, "Content-Type": "audio/webm"}).status_code == 400
    big = b"0" * (speech.MAX_BYTES + 1)
    assert c.post("/transcribe", content=big, headers={**H, "Content-Type": "audio/webm"}).status_code == 413


def test_says_so_when_whisper_is_not_installed(monkeypatch):
    def missing(audio: bytes):
        raise speech.NotInstalled("Speech to text is not installed on the model service.")

    monkeypatch.setattr(speech, "whisper", missing)
    out = client(monkeypatch).post("/transcribe", content=b"x", headers={**H, "Content-Type": "audio/webm"})
    assert out.status_code == 503
    assert "not installed" in out.json()["detail"]
