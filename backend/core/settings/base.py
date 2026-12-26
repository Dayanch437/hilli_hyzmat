import os
import sys
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(BASE_DIR / "apps"))

SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY",
    "django-insecure-pge@9fwtayqb56w$7nhlo8cbdqpfs*ypf!@e!m&7icuve1w=dp",
)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    # Third-party apps
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",

    # Local apps
    "utils",
    "users",
    "hr",
    "attendance",
    "crm",
    "logistics",
    "purchasing",
    "chat",
    "tiger",
]

AUTH_USER_MODEL = "users.Staff"

ASGI_APPLICATION = "core.asgi.application"
# Redis carries live events from Gunicorn to the live service. Without REDIS_URL they stay
# inside one process, which is enough for development.
REDIS_URL = os.environ.get("REDIS_URL", "")
# A quiet live connection waits 5 s for Redis at a time. redis-py's own limit is also 5 s and
# would close the WebSocket, so ours must be longer.
REDIS_READ_TIMEOUT = 15
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {
            "hosts": [{"address": REDIS_URL, "socket_timeout": REDIS_READ_TIMEOUT}],
            "prefix": "hilli",
        },
    }
    if REDIS_URL
    else {"BACKEND": "channels.layers.InMemoryChannelLayer"}
}

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"
ASGI_APPLICATION = "core.asgi.application"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Ashgabat"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"
# Delivery photos: never served by Nginx, only through an endpoint that checks the login
PRIVATE_MEDIA_ROOT = BASE_DIR / "private_media"

ALLOW_PREVIEW_UI = os.environ.get("ALLOW_PREVIEW_UI", "false").lower() == "true"

CORS_ALLOW_ALL_ORIGINS = (
    os.environ.get(
        "CORS_ALLOW_ALL_ORIGINS",
        "true" if os.environ.get("DJANGO_ENV", "dev").lower() != "prod" else "false",
    ).lower()
    == "true"
)
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    # The app sends ?format=pdf itself; DRF would answer 404 for it
    "URL_FORMAT_OVERRIDE": None,
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "users.authentication.StaffJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Hilli Hyzmat API",
    "DESCRIPTION": (
        "Internal company ERP-companion backend: JWT auth, roles & dynamic permissions, "
        "HR tasks, CRM leads & deliveries, internal chat, NFC attendance, and live Logo Tiger dashboards."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SWAGGER_UI_SETTINGS": {
        "persistAuthorization": True,
        "displayRequestDuration": True,
    },
    "COMPONENT_SPLIT_REQUEST": True,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# The Saýlan app has no token refresh, so its login lasts a full working day
APP_TOKEN_LIFETIME = timedelta(hours=12)

# "Backup now" of Baslyk: a command that ends when the dump is ready, and where dumps are kept
BACKUP_COMMAND = os.environ.get("BACKUP_COMMAND", "")
BACKUP_FOLDER = os.environ.get("BACKUP_FOLDER", "")

LOGO_TIGER = {
    "HOST": os.environ.get("TIGER_DB_HOST", "127.0.0.1"),
    "PORT": int(os.environ.get("TIGER_DB_PORT", "1433")),
    "NAME": os.environ.get("TIGER_DB_NAME", "LOGO"),
    "USER": os.environ.get("TIGER_DB_USER", "sa"),
    "PASSWORD": os.environ.get("TIGER_DB_PASSWORD", ""),
    "FIRM_NR": os.environ.get("TIGER_FIRM_NR", "002"),
    "PERIOD_NR": os.environ.get("TIGER_PERIOD_NR", "01"),
    "TIMEOUT": int(os.environ.get("TIGER_DB_TIMEOUT", "5")),
    "CACHE_TTL": int(os.environ.get("TIGER_CACHE_TTL", "30")),
}
