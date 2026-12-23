# Deploying Hilli Hyzmat to `192.168.100.202` (Internal LAN)

This guide deploys the backend on **`192.168.100.202`** (the same LAN server that hosts your **Logo Tiger** MS SQL Server database) over internal office HTTP (`http://192.168.100.202`).

```text
Office PCs / Phones (192.168.100.x)
        │  HTTP :80 (or :8080)
        ▼
   ┌─────────┐       ┌─────────────────────┐       ┌────────────────────────┐
   │  Nginx  │ ────► │  Django + Gunicorn  │ ────► │  PostgreSQL (app DB)   │
   └─────────┘       └──────────┬──────────┘       └────────────────────────┘
                                │ READ-ONLY SELECT WITH (NOLOCK)
                                │ (host.docker.internal:1433 / 127.0.0.1:1433)
                                ▼
                     ┌─────────────────────┐
                     │ Logo Tiger MS SQL   │
                     │ DB: LOGO (Firm 002) │
                     └─────────────────────┘
```

---

## Step 1 (CRITICAL): Create a Read-Only Login in Logo Tiger SQL Server

**Never use `sa` in production.** Open **SSMS** (or **DBeaver**) on `192.168.100.202` and run this SQL once to create a login that **cannot** modify, insert, or delete anything in Logo Tiger:

```sql
USE master;
GO
CREATE LOGIN hilli_readonly WITH PASSWORD = 'StrongReadOnlyPass!2026', CHECK_POLICY = ON;
GO

USE LOGO;
GO
CREATE USER hilli_readonly FOR LOGIN hilli_readonly;
ALTER ROLE db_datareader ADD MEMBER hilli_readonly;
GRANT SELECT ON dbo.KASA_ISLEM_KONTROL TO hilli_readonly;
GO
```

> **Verify SQL Server TCP/IP is enabled (Windows Server):**
> 1. Open **SQL Server Configuration Manager** → **SQL Server Network Configuration** → **Protocols for MSSQLSERVER** → ensure **TCP/IP = Enabled** and port **1433** is active under IPAll.
> 2. Ensure SQL Server authentication is set to **SQL Server and Windows Authentication mode**.
> 3. If you changed either setting, restart the SQL Server service during off-hours.

---

## Option A (Recommended): Deploy with Docker Compose

Works on **Ubuntu/Debian Linux** (Docker Engine) and **Windows Server / Windows 10/11** (Docker Desktop).

### 1. Clone the repository on `192.168.100.202`
```bash
git clone https://github.com/Dayanch437/hilli_hyzmat.git
cd hilli_hyzmat
```

### 2. Create `.env.prod` from the template
```bash
cp .env.prod.example .env.prod
```
Edit `.env.prod` and replace the 3 `CHANGE_ME` values:
- `DJANGO_SECRET_KEY` — generate a random key:
  ```bash
  python3 -c "import secrets; print(secrets.token_urlsafe(50))"
  ```
- `DB_PASSWORD` — strong password for PostgreSQL
- `TIGER_DB_PASSWORD` — the password you set for `hilli_readonly` in Step 1

> **Port 80 already in use (e.g., IIS)?** Change `APP_PORT=8080` in `.env.prod`. Then access the app at `http://192.168.100.202:8080`.
>
> **If `host.docker.internal` cannot reach SQL Server on Linux:** set `TIGER_DB_HOST=192.168.100.202` in `.env.prod` and ensure port `1433` listens on `192.168.100.202` (not just `127.0.0.1`).

### 3. Build and start all services
```bash
docker compose --env-file .env.prod up -d --build
```
On first boot, `backend` automatically:
1. Waits for PostgreSQL
2. Runs `manage.py migrate`
3. Runs `manage.py seed_roles` (creates the 14 company roles)
4. Runs `manage.py collectstatic`
5. Starts Gunicorn (`3` workers) behind Nginx

Check logs:
```bash
docker compose logs -f backend
```

### 4. Create the first `Baslyk` admin account
```bash
docker compose exec backend python manage.py createsuperuser
```
Then assign the `Baslyk` role to that user (replace `admin` with the username you entered):
```bash
docker compose exec backend python manage.py shell -c "
from users.models import Staff, Role
from users.enums import Roles
u = Staff.objects.get(username='admin')
u.roles.add(Role.objects.get(name=Roles.BASLYK))
print('Assigned Baslyk role to:', u.username)
"
```

### 5. Verify from any PC or phone on the office Wi-Fi
- Health check: `http://192.168.100.202/api/health/` → `{"status": "ok"}`
- Swagger UI: `http://192.168.100.202/api/docs/`
- Django Admin: `http://192.168.100.202/admin/`
- Temporary Preview UI: `http://192.168.100.202/` *(set `ALLOW_PREVIEW_UI=false` in `.env.prod` once the real frontend is deployed)*

---

## Option B: Windows Server Without Docker (Native Python + Waitress)

Use this if `192.168.100.202` is a Windows Server running Logo Tiger where Docker is not installed.

### 1. Install prerequisites on `192.168.100.202`
- **Python 3.12+** (check *"Add Python to PATH"*)
- **Git for Windows**
- **uv** (in PowerShell):
  ```powershell
  powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
  ```
- *(Recommended for production DB)* **PostgreSQL 16 for Windows**, or start immediately with SQLite (`DB_ENGINE=django.db.backends.sqlite3`) and migrate to PostgreSQL later.

### 2. Clone & install dependencies
```powershell
git clone https://github.com/Dayanch437/hilli_hyzmat.git C:\hilli_hyzmat
cd C:\hilli_hyzmat\backend
uv sync --frozen --no-dev
```

### 3. Configure `C:\hilli_hyzmat\backend\.env`
Copy `.env.prod.example` to `C:\hilli_hyzmat\backend\.env` and set:
```env
DJANGO_ENV=prod
DJANGO_SECRET_KEY=<random-50-char-key>
DJANGO_ALLOWED_HOSTS=192.168.100.202,localhost,127.0.0.1
DJANGO_CSRF_TRUSTED_ORIGINS=http://192.168.100.202:8000,http://192.168.100.202
DJANGO_USE_HTTPS=false
CORS_ALLOW_ALL_ORIGINS=true
ALLOW_PREVIEW_UI=true

# PostgreSQL (recommended) — or set DB_ENGINE=django.db.backends.sqlite3 for quick start
DB_ENGINE=django.db.backends.postgresql
DB_NAME=hilli_hyzmat
DB_USER=hilli
DB_PASSWORD=<your-postgres-password>
DB_HOST=127.0.0.1
DB_PORT=5432

# Local Logo Tiger SQL Server (same machine -> 127.0.0.1)
TIGER_DB_HOST=127.0.0.1
TIGER_DB_PORT=1433
TIGER_DB_NAME=LOGO
TIGER_DB_USER=hilli_readonly
TIGER_DB_PASSWORD=<readonly-password>
TIGER_FIRM_NR=002
TIGER_PERIOD_NR=01
```

### 4. Migrate, seed roles, collect static & create `Baslyk` superuser
```powershell
cd C:\hilli_hyzmat\backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_roles
.\.venv\Scripts\python.exe manage.py collectstatic --noinput
.\.venv\Scripts\python.exe manage.py createsuperuser
```

### 5. Run the production server (`waitress`)
```powershell
.\.venv\Scripts\waitress-serve.exe --host=0.0.0.0 --port=8000 --threads=8 core.wsgi:application
```
> To run automatically in the background after Windows reboots, register that command as a Windows Service using **NSSM** (`nssm install HilliHyzmat`).

---

## Step 2: Allow LAN Access in the Firewall

### Windows Firewall (PowerShell as Administrator)
```powershell
# For Docker (port 80) — or change 80 to 8000 / 8080 as needed
New-NetFirewallRule -DisplayName "Hilli Hyzmat LAN HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Profile Private,Domain -Action Allow
```

### Ubuntu / Debian (`ufw`)
```bash
sudo ufw allow from 192.168.100.0/24 to any port 80 proto tcp
```

> **Security tip:** Keep port `80`/`8080` restricted to your office LAN (`192.168.100.0/24`) — do not forward it to the public internet without HTTPS.

---

## Day-to-Day Operations

### Deploy updates after `git push`
```bash
cd hilli_hyzmat
git pull origin main
docker compose --env-file .env.prod up -d --build
```

### Backup PostgreSQL database
```bash
docker compose exec -T db pg_dump -U hilli hilli_hyzmat > hilli_backup_$(date +%F).sql
```

### Check container status & logs
```bash
docker compose ps
docker compose logs -f --tail=100 backend
```
