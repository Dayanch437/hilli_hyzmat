#!/usr/bin/env sh
set -eu

# Wait for PostgreSQL when DB_ENGINE is postgresql
if [ "${DB_ENGINE:-django.db.backends.postgresql}" = "django.db.backends.postgresql" ]; then
    echo "Waiting for PostgreSQL at ${DB_HOST:-db}:${DB_PORT:-5432}..."
    python - <<'PY'
import os, socket, time, sys
host = os.environ.get("DB_HOST", "db")
port = int(os.environ.get("DB_PORT", "5432"))
for attempt in range(30):
    try:
        with socket.create_connection((host, port), timeout=2):
            print("PostgreSQL is ready.")
            sys.exit(0)
    except OSError:
        time.sleep(1)
print("ERROR: PostgreSQL did not become ready in time.", file=sys.stderr)
sys.exit(1)
PY
fi

echo "Running migrations..."
python manage.py migrate --noinput

echo "Seeding default roles..."
python manage.py seed_roles

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Starting Gunicorn..."
exec gunicorn core.wsgi:application \
    --bind 0.0.0.0:8000 \
    --workers "${GUNICORN_WORKERS:-3}" \
    --timeout "${GUNICORN_TIMEOUT:-60}" \
    --access-logfile - \
    --error-logfile -
