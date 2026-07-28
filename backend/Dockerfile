# ── Stage 1: builder ─────────────────────────────────────────────────────────
FROM python:3.11-slim AS builder

WORKDIR /build

# Install build tools needed by some Python packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt .
RUN pip install --upgrade pip \
 && pip install --no-cache-dir --prefix=/install -r requirements.txt


# ── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM python:3.11-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Non-root user
RUN useradd --create-home --shell /bin/bash appuser

# Copy installed packages from builder
COPY --from=builder /install /usr/local

# Application layout inside the container:
#   /app/policy-lens-ai/   ← existing AI system
#   /app/backend/          ← this FastAPI backend
WORKDIR /app

COPY policy-lens-ai /app/policy-lens-ai
COPY backend        /app/backend

# Set PYTHONPATH so every import in policy-lens-ai resolves
ENV PYTHONPATH="/app/policy-lens-ai:/app/backend"
ENV POLICY_LENS_AI_PATH="/app/policy-lens-ai"

# Persistent storage directories
RUN mkdir -p /app/data /app/backend/uploads \
 && chown -R appuser:appuser /app

USER appuser

WORKDIR /app/backend

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
