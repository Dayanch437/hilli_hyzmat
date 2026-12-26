import os
from pathlib import Path

from .base import *  # noqa: F401, F403

# Only for a test server: error pages then show code and variables to anyone who opens them
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"
DEFAULT_EXCEPTION_REPORTER_FILTER = "utils.debug.CarefulFilter"

ALLOWED_HOSTS = [
    host.strip()
    for host in os.environ.get(
        "DJANGO_ALLOWED_HOSTS", "192.168.100.202,localhost,127.0.0.1"
    ).split(",")
    if host.strip()
]

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "DJANGO_CSRF_TRUSTED_ORIGINS", "http://192.168.100.202"
    ).split(",")
    if origin.strip()
]

_DB_ENGINE = os.environ.get("DB_ENGINE", "django.db.backends.postgresql")
if _DB_ENGINE.endswith("sqlite3"):
    DATABASES = {
        "default": {
            "ENGINE": _DB_ENGINE,
            "NAME": Path(os.environ.get("DB_NAME", str(BASE_DIR / "db.sqlite3"))),  # noqa: F405
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": _DB_ENGINE,
            "NAME": os.environ.get("DB_NAME", "hilli_hyzmat"),
            "USER": os.environ.get("DB_USER", "hilli"),
            "PASSWORD": os.environ.get("DB_PASSWORD", ""),
            "HOST": os.environ.get("DB_HOST", "db"),
            "PORT": os.environ.get("DB_PORT", "5432"),
            "CONN_MAX_AGE": 60,
        }
    }

# Plain HTTP on internal LAN by default; set DJANGO_USE_HTTPS=true behind TLS proxy
USE_HTTPS = os.environ.get("DJANGO_USE_HTTPS", "false").lower() == "true"
if USE_HTTPS:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = USE_HTTPS
CSRF_COOKIE_SECURE = USE_HTTPS

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {"class": "logging.StreamHandler"},
    },
    "root": {
        "handlers": ["console"],
        "level": os.environ.get("DJANGO_LOG_LEVEL", "INFO"),
    },
}
