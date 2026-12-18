# hilli_hyzmat

## Project Structure

- `backend/` — Django backend (`core`, `users`, `hr`, `crm`, `utils`, `api`)
- `frontend/` — Frontend application

## Backend Setup

```bash
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py seed_roles
uv run python manage.py runserver
```
