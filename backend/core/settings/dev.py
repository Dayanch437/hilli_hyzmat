import sys

from .base import *  # noqa: F401, F403

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",  # noqa: F405
    }
}

EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

if not LOGO_TIGER["PASSWORD"]:  # noqa: F405
    LOGO_TIGER["PASSWORD"] = "LogoLocal!2026"  # noqa: F405

# Test runs only: the real hasher is slow on purpose and every test creates users
if "test" in sys.argv[1:2]:
    PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
