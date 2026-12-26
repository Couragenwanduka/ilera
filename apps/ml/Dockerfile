# Ìlera model service. The same locked packages as local development (uv.lock), no dev tools.
FROM ghcr.io/astral-sh/uv:0.12.15 AS uv

FROM python:3.12-slim
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PROJECT_ENVIRONMENT=/opt/venv UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY ilera_ml ./ilera_ml

# MLflow keeps runs and models under /data (a volume). Training and serving both run with /data
# as the working directory, so the paths MLflow records are the same for both.
RUN useradd --system --create-home --uid 10001 app && mkdir /data && chown app /data
USER app
WORKDIR /data
ENV PATH=/opt/venv/bin:$PATH PYTHONPATH=/app MLFLOW_TRACKING_URI=sqlite:////data/mlflow.db \
    MLFLOW_DISABLE_AGENT_HINT=1 PYTHONUNBUFFERED=1
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8090/health', timeout=4)"
CMD ["uvicorn", "ilera_ml.service:app", "--host", "0.0.0.0", "--port", "8090"]
