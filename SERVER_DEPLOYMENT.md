# Hilli Hyzmat — Server Installation & Deployment Guide (`162.62.62.80`)

This document explains **everything installed and configured** on the Ubuntu 26.04 server (`162.62.62.80`), **why** each component is set up that way, how to reproduce the entire setup from scratch on any fresh Ubuntu server, and how to manage, update, back up, and troubleshoot it day-to-day.

---

## 1. Architecture Overview

```text
Internet / Office Users (HTTP :80)
            │
            ▼
┌──────────────────────────────┐
│  Nginx (:80)                 │  Serves /static/ and /media/ directly.
│  /etc/nginx/sites-available/ │  Proxies /api/, /admin/, / -> 127.0.0.1:8000
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│  Gunicorn (127.0.0.1:8000)   │  2 WSGI worker processes running Django 6.1.4
│  systemd: hilli-backend      │  Python 3.12 managed by uv (/opt/hilli_hyzmat/backend/.venv)
└──────┬────────────────┬──────┘
       │                │
       │ Read / Write   │ STRICTLY READ-ONLY (SELECT ... WITH (NOLOCK))
       ▼                ▼
┌─────────────────┐   ┌──────────────────────────────────────────┐
│ PostgreSQL 18   │   │ Docker: logo_mssql (127.0.0.1:1433)      │
│ 127.0.0.1:5432  │   │ SQL Server 2022 Express (1024 MB cap)    │
│ DB: hilli_hyzmat│   │ DB: LOGO (restored from .bak)            │
│ User: hilli     │   │ Login: hilli_readonly (db_datareader)    │
└─────────────────┘   └──────────────────────────────────────────┘
```

### Why this exact stack?
- **Two separate databases by design:**
  - **PostgreSQL 18 (`hilli_hyzmat`)** stores all data our app creates & modifies: staff accounts, roles & permissions, HR tasks, CRM leads & deliveries, internal chat, and attendance.
  - **MS SQL Server (`LOGO`)** is Logo Tiger's database. Django connects with a **read-only** login (`hilli_readonly`) so it is impossible for our app to ever alter Logo Tiger records.
- **Native PostgreSQL + Gunicorn + Nginx (instead of Docker for everything):** On a 2 vCPU / 2 GB RAM cloud VM, running PostgreSQL, Gunicorn, and Nginx natively uses only ~180 MB RAM, leaving maximum memory for SQL Server 2022.
- **Docker only for MS SQL Server (`logo_mssql`):** Ubuntu 26.04 does not have a native Microsoft `mssql-server-2022` APT repo. Running `mcr.microsoft.com/mssql/server:2022-latest` inside Docker with `MSSQL_MEMORY_LIMIT_MB=1024` works cleanly, isolates SQL Server, and keeps data persistent in the `logo_mssql_data` Docker volume.
- **Python 3.12 via `uv`:** Ubuntu 26.04 ships with system Python 3.14, where prebuilt binary wheels for some packages (`pymssql`) aren't always available. `uv sync --python 3.12` downloads a standalone Python 3.12 runtime and installs exact versions from `backend/uv.lock`.
- **Both databases bound to `127.0.0.1` only:** Neither PostgreSQL (`5432`) nor SQL Server (`1433`) is reachable from the public internet — only Django on the same machine can talk to them.

---

## 2. Server Map (Where Everything Lives on `162.62.62.80`)

| Component | Location / Name | Purpose |
|---|---|---|
| Git repository | `/opt/hilli_hyzmat` | Full cloned repo (`main` branch) |
| Django project | `/opt/hilli_hyzmat/backend` | Django app, `manage.py`, `.venv` |
| Environment secrets | `/opt/hilli_hyzmat/backend/.env` (`chmod 600`) | Production settings, DB passwords, secret key |
| Static files | `/opt/hilli_hyzmat/backend/staticfiles/` | Collected Django Admin & Swagger UI assets |
| Uploaded media | `/opt/hilli_hyzmat/backend/media/` | User-uploaded files |
| `uv` binary | `/root/.local/bin/uv` | Fast Python/venv package manager |
| Gunicorn service | `/etc/systemd/system/hilli-backend.service` | Keeps Django running & restarts on crash/reboot |
| Nginx site config | `/etc/nginx/sites-available/hilli_hyzmat` | Reverse proxy on port `80` (symlinked in `sites-enabled/`) |
| SQL Server backup file | `/var/backups/logo/LOGO202612211800.bak` | Mounted read-only into `logo_mssql` at `/backup` |
| SQL Server container | `logo_mssql` (Docker volume `logo_mssql_data`) | SQL Server 2022 Express listening on `127.0.0.1:1433` |

### Live URLs
- **Temporary Preview UI:** `http://162.62.62.80/`
- **Swagger UI (API Docs):** `http://162.62.62.80/api/docs/`
- **ReDoc:** `http://162.62.62.80/api/redoc/`
- **OpenAPI Schema:** `http://162.62.62.80/api/schema/`
- **Django Admin:** `http://162.62.62.80/admin/`
- **Health Check:** `http://162.62.62.80/api/health/`

---

## 3. Full Step-by-Step Installation (From Scratch)

Follow these steps if you ever need to rebuild the server from a clean Ubuntu 24.04/26.04 VM.

### Step 1 — Install system packages (`nginx`, `postgresql`, `docker.io`, `uv`)
```bash
ssh root@162.62.62.80

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y git curl nginx postgresql postgresql-contrib docker.io ca-certificates
systemctl enable --now postgresql nginx docker

# Install uv (Python + dependency manager)
curl -LsSf https://astral.sh/uv/install.sh | sh
mkdir -p /var/backups/logo
```

### Step 2 — Create the PostgreSQL user & UTF-8 database
```bash
su - postgres -c "psql -c \"CREATE USER hilli WITH PASSWORD '<STRONG_PG_PASSWORD>';\""
su - postgres -c "psql -c \"CREATE DATABASE hilli_hyzmat OWNER hilli ENCODING 'UTF8' TEMPLATE template0;\""
```
> Using `ENCODING 'UTF8'` ensures Turkmen characters (`Ý`, `Ö`, `Ü`, `Ş`, `Ž`, `Ä`, `Ç`, `Ň`) store and search properly.

### Step 3 — Clone the repository & install Python 3.12 dependencies
```bash
git clone https://github.com/Dayanch437/hilli_hyzmat.git /opt/hilli_hyzmat
cd /opt/hilli_hyzmat/backend
/root/.local/bin/uv sync --python 3.12 --frozen --no-dev
```

### Step 4 — Create `/opt/hilli_hyzmat/backend/.env`
Generate a random `DJANGO_SECRET_KEY`:
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(50))"
```
Create `/opt/hilli_hyzmat/backend/.env` (automatically loaded by `core/settings/__init__.py` via `python-dotenv`):
```env
DJANGO_ENV=prod
DJANGO_SECRET_KEY=<PASTE_GENERATED_50_CHAR_SECRET>
DJANGO_ALLOWED_HOSTS=162.62.62.80,localhost,127.0.0.1
DJANGO_CSRF_TRUSTED_ORIGINS=http://162.62.62.80
DJANGO_USE_HTTPS=false
DJANGO_LOG_LEVEL=INFO
CORS_ALLOW_ALL_ORIGINS=true
ALLOW_PREVIEW_UI=true

DB_ENGINE=django.db.backends.postgresql
DB_NAME=hilli_hyzmat
DB_USER=hilli
DB_PASSWORD=<STRONG_PG_PASSWORD>
DB_HOST=127.0.0.1
DB_PORT=5432

TIGER_DB_HOST=127.0.0.1
TIGER_DB_PORT=1433
TIGER_DB_NAME=LOGO
TIGER_DB_USER=hilli_readonly
TIGER_DB_PASSWORD=<STRONG_READONLY_SQL_PASSWORD>
TIGER_FIRM_NR=002
TIGER_PERIOD_NR=01
TIGER_DB_TIMEOUT=5
TIGER_CACHE_TTL=30
```
Lock down file permissions:
```bash
chmod 600 /opt/hilli_hyzmat/backend/.env
```

### Step 5 — Run migrations, seed roles, collect static files & create `Baslyk` admin
```bash
cd /opt/hilli_hyzmat/backend
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py seed_roles
.venv/bin/python manage.py collectstatic --noinput

# Create initial superuser and attach the 'Baslyk' role
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py shell -c "
from users.models import Staff, Role
from users.enums import Roles
u = Staff.objects.get(username='admin')
u.roles.add(Role.objects.get(name=Roles.BASLYK))
print('Assigned Baslyk role to:', u.username)
"
```

### Step 6 — Configure the Gunicorn `systemd` service
Create `/etc/systemd/system/hilli-backend.service`:
```ini
[Unit]
Description=Hilli Hyzmat Django Gunicorn Service
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=/opt/hilli_hyzmat/backend
ExecStart=/opt/hilli_hyzmat/backend/.venv/bin/gunicorn core.wsgi:application --bind 127.0.0.1:8000 --workers 2 --timeout 60 --access-logfile - --error-logfile -
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```
Enable and start it:
```bash
systemctl daemon-reload
systemctl enable --now hilli-backend
```

### Step 7 — Configure Nginx on port `80`
Create `/etc/nginx/sites-available/hilli_hyzmat`:
```nginx
server {
    listen 80 default_server;
    server_name _;

    client_max_body_size 25M;

    location /static/ {
        alias /opt/hilli_hyzmat/backend/staticfiles/;
        expires 7d;
        add_header Cache-Control "public, immutable";
    }

    location /media/ {
        alias /opt/hilli_hyzmat/backend/media/;
        expires 7d;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```
Enable the site and reload Nginx:
```bash
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/hilli_hyzmat /etc/nginx/sites-enabled/hilli_hyzmat
nginx -t
systemctl restart nginx
```

### Step 8 — Start MS SQL Server 2022 in Docker & restore the Logo Tiger `.bak`
Start the container (bound strictly to `127.0.0.1:1433`):
```bash
docker run -d \
  --name logo_mssql \
  --restart unless-stopped \
  -e 'ACCEPT_EULA=Y' \
  -e 'MSSQL_PID=Express' \
  -e 'MSSQL_MEMORY_LIMIT_MB=1024' \
  -e 'MSSQL_SA_PASSWORD=<STRONG_SA_PASSWORD>' \
  -p 127.0.0.1:1433:1433 \
  -v /var/backups/logo:/backup:ro \
  -v logo_mssql_data:/var/opt/mssql \
  mcr.microsoft.com/mssql/server:2022-latest
```
From your Mac, upload the backup file (compressed on the fly with `-C`):
```bash
scp -C /Users/dayanch/Downloads/LOGO202612211800.bak root@162.62.62.80:/var/backups/logo/LOGO202612211800.bak
```
On the server, make the `.bak` readable by the `mssql` user inside Docker, restore `LOGO`, and create the strictly read-only `hilli_readonly` login:
```bash
chmod 755 /var/backups/logo && chmod 644 /var/backups/logo/LOGO202612211800.bak

/opt/hilli_hyzmat/backend/.venv/bin/python - <<'PY'
import pymssql

conn = pymssql.connect("127.0.0.1", "sa", "<STRONG_SA_PASSWORD>", "master", port=1433, autocommit=True)
cur = conn.cursor(as_dict=True)

cur.execute("RESTORE FILELISTONLY FROM DISK = N'/backup/LOGO202612211800.bak'")
files = cur.fetchall()
data_name = next(f["LogicalName"] for f in files if f["Type"] == "D")
log_name = next(f["LogicalName"] for f in files if f["Type"] == "L")

cur.execute(f"""
RESTORE DATABASE [LOGO]
FROM DISK = N'/backup/LOGO202612211800.bak'
WITH
    MOVE N'{data_name}' TO N'/var/opt/mssql/data/LOGO.mdf',
    MOVE N'{log_name}' TO N'/var/opt/mssql/data/LOGO_log.ldf',
    REPLACE,
    RECOVERY
""")

cur.execute("IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'hilli_readonly') CREATE LOGIN [hilli_readonly] WITH PASSWORD = N'<STRONG_READONLY_SQL_PASSWORD>', CHECK_POLICY = ON;")
cur.execute("USE [LOGO]; IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'hilli_readonly') CREATE USER [hilli_readonly] FOR LOGIN [hilli_readonly];")
cur.execute("USE [LOGO]; ALTER ROLE [db_datareader] ADD MEMBER [hilli_readonly];")
cur.execute("USE [LOGO]; IF OBJECT_ID(N'dbo.KASA_ISLEM_KONTROL') IS NOT NULL GRANT SELECT ON dbo.KASA_ISLEM_KONTROL TO [hilli_readonly];")
conn.close()
print("Restore & read-only login complete!")
PY
```

---

## 4. Day-to-Day Operations Cheat Sheet

### Check service status & logs
```bash
# Check all services at once
systemctl status hilli-backend nginx postgresql --no-pager
docker ps --filter name=logo_mssql

# Follow live Django / Gunicorn logs
journalctl -u hilli-backend -f

# Check Nginx access / error logs
tail -f /var/log/nginx/access.log /var/log/nginx/error.log

# Check SQL Server logs
docker logs --tail 50 logo_mssql
```

### Deploy code updates (after you push to `main`)
```bash
ssh root@162.62.62.80 "
cd /opt/hilli_hyzmat && \
git pull origin main && \
cd backend && \
/root/.local/bin/uv sync --python 3.12 --frozen --no-dev && \
.venv/bin/python manage.py migrate --noinput && \
.venv/bin/python manage.py collectstatic --noinput && \
systemctl restart hilli-backend
"
```

### Backup & restore PostgreSQL (our app database)
```bash
# Backup (run on server)
su - postgres -c "pg_dump hilli_hyzmat" > /var/backups/hilli_pg_$(date +%F).sql

# Restore (if ever needed)
su - postgres -c "psql hilli_hyzmat" < /var/backups/hilli_pg_YYYY-MM-DD.sql
```

### Refresh the Logo Tiger test DB with a newer `.bak`
1. Upload the new `.bak` from your Mac:
   ```bash
   scp -C /path/to/NEW_LOGO.bak root@162.62.62.80:/var/backups/logo/LOGO_NEW.bak
   ```
2. On the server, run `chmod 644 /var/backups/logo/LOGO_NEW.bak` and re-run the Python restore snippet from Step 8 (pointing to `/backup/LOGO_NEW.bak` — remember to close open connections with `ALTER DATABASE [LOGO] SET SINGLE_USER WITH ROLLBACK IMMEDIATE` before `RESTORE`, then `ALTER DATABASE [LOGO] SET MULTI_USER` after).

### Disable the temporary Preview UI once your real frontend is ready
In `/opt/hilli_hyzmat/backend/.env`:
```env
ALLOW_PREVIEW_UI=false
CORS_ALLOW_ALL_ORIGINS=false
CORS_ALLOWED_ORIGINS=https://your-frontend-domain.com
```
Then restart Django:
```bash
systemctl restart hilli-backend
```

### Add a domain name + free HTTPS (Let's Encrypt) later
Once you point a domain (e.g. `api.hillihyzmat.com`) to `162.62.62.80`:
1. Install Certbot:
   ```bash
   apt-get install -y certbot python3-certbot-nginx
   ```
2. Update `server_name api.hillihyzmat.com;` in `/etc/nginx/sites-available/hilli_hyzmat` and run:
   ```bash
   certbot --nginx -d api.hillihyzmat.com
   ```
3. Update `/opt/hilli_hyzmat/backend/.env`:
   ```env
   DJANGO_ALLOWED_HOSTS=api.hillihyzmat.com,162.62.62.80,localhost,127.0.0.1
   DJANGO_CSRF_TRUSTED_ORIGINS=https://api.hillihyzmat.com
   DJANGO_USE_HTTPS=true
   ```
4. Restart: `systemctl restart hilli-backend`

### Switch from test Docker SQL Server to your real office Logo Tiger server later
You do **not** need to rewrite any code — just edit `/opt/hilli_hyzmat/backend/.env`:
```env
TIGER_DB_HOST=<OFFICE_LOGO_SERVER_IP_OR_VPN_IP>
TIGER_DB_PORT=1433
TIGER_DB_USER=hilli_readonly
TIGER_DB_PASSWORD=<OFFICE_READONLY_PASSWORD>
```
Then `systemctl restart hilli-backend` (and optionally `docker stop logo_mssql` to free ~1 GB RAM).

---

## 5. Security Checklist

- [ ] **Change the initial `admin` password** immediately (log in at `http://162.62.62.80/admin/` or call `POST /api/v1/users/change-password/`).
- [ ] **Keep ports `5432` (PostgreSQL) and `1433` (SQL Server) bound to `127.0.0.1`** — never expose them publicly.
- [ ] **Firewall:** Keep only ports `22` (SSH), `80` (HTTP), and `443` (HTTPS) open in your cloud provider security group / `ufw`.
- [ ] **Restrict CORS** (`CORS_ALLOW_ALL_ORIGINS=false` + explicit `CORS_ALLOWED_ORIGINS`) once your real frontend URL is finalized.
- [ ] **Never commit `.env`** to git (already ignored by `.gitignore`).

---

## 6. Quick Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| `502 Bad Gateway` | Gunicorn (`hilli-backend`) stopped or crashed | `journalctl -u hilli-backend -n 50 --no-pager` and `systemctl restart hilli-backend` |
| `503 Logo Tiger database is temporarily unavailable` | `logo_mssql` container stopped or wrong `TIGER_DB_*` credentials in `.env` | Check `docker ps -a --filter name=logo_mssql` and `docker logs --tail 30 logo_mssql` |
| `400 Bad Request` on a new domain/IP | Host missing from `DJANGO_ALLOWED_HOSTS` | Add the host to `DJANGO_ALLOWED_HOSTS` in `/opt/hilli_hyzmat/backend/.env` and restart `hilli-backend` |
| `403 Forbidden (CSRF verification failed)` in `/admin/` | Origin missing from `DJANGO_CSRF_TRUSTED_ORIGINS` or `DJANGO_USE_HTTPS=true` on plain HTTP | Add `http://<ip>` to `DJANGO_CSRF_TRUSTED_ORIGINS` and ensure `DJANGO_USE_HTTPS=false` until HTTPS is enabled |
| High memory usage | SQL Server + Gunicorn workers on 2 GB RAM | Check `free -h`; `logo_mssql` is already capped at `1024 MB` and `2 GB` swap is active |

---

> **Looking for the internal LAN Docker Compose / Windows Server deployment guide?** See [DEPLOY.md](DEPLOY.md).
