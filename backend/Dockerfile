FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_PROJECT_ENVIRONMENT=/app/.venv \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# Install curl for container healthcheck
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Install uv for fast, deterministic lockfile installs
COPY --from=ghcr.io/astral-sh/uv:0.6 /uv /uvx /bin/

# Install Python dependencies first (cached Docker layer)
COPY backend/pyproject.toml backend/uv.lock /app/backend/
RUN cd /app/backend && uv sync --frozen --no-dev --no-install-project

# Copy application code & optional temporary preview UI
COPY backend /app/backend
COPY frontend/preview.html /app/frontend/preview.html

RUN chmod +x /app/backend/entrypoint.sh

WORKDIR /app/backend
EXPOSE 8000

ENTRYPOINT ["/app/backend/entrypoint.sh"]
