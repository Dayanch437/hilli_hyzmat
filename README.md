# hilli_hyzmat

## Project Structure

- `backend/` — Django REST backend
  - `core/` — Project configuration (`settings/{base,dev,prod}.py`, `urls.py`, `asgi.py`, `wsgi.py`)
  - `apps/` — Domain apps (`users`, `hr`, `attendance`, `crm`, `chat`, `tiger`, `utils`)
  - `api/` — Versioned REST API (`v1/{users,hr,attendance,crm,chat,tiger,common}`)
  - `API_DOCS.md` — Frontend handoff guide documenting all ready endpoints
- `frontend/` — Frontend application (currently includes temporary `preview.html`)

## Backend Setup

```bash
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py seed_roles
uv run python manage.py runserver
```

## API & Deployment Documentation

- **Swagger UI:** `http://127.0.0.1:8000/api/docs/`
- **ReDoc:** `http://127.0.0.1:8000/api/redoc/`
- **OpenAPI Schema:** `http://127.0.0.1:8000/api/schema/`
- **Frontend Handoff Guide:** [backend/API_DOCS.md](backend/API_DOCS.md)
- **Logo Tiger Tables Reference:** [backend/LOGO_TIGER_TABLES.md](backend/LOGO_TIGER_TABLES.md)
- **Live Cloud Server Guide (`162.62.62.80`):** [SERVER_DEPLOYMENT.md](SERVER_DEPLOYMENT.md)
- **Internal LAN / Docker Compose / Windows Server Guide:** [DEPLOY.md](DEPLOY.md)
