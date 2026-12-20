# hilli_hyzmat

## Project Structure

- `backend/` — Django backend
  - `core/` — Project configuration (`settings.py`, `urls.py`, `asgi.py`, `wsgi.py`)
  - `apps/` — Domain apps (`users`, `hr`, `crm`, `chat`, `utils`)
  - `api/` — Versioned API layer (`v1/users`, `v1/hr`, `v1/crm`, `v1/chat`)
- `frontend/` — Frontend application

## Backend Setup

```bash
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py seed_roles
uv run python manage.py runserver
```
