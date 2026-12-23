import os
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env if present (never overwrites env vars passed by Docker/systemd)
_BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(_BASE_DIR / ".env", override=False)

env = os.environ.get("DJANGO_ENV", "dev").lower()

if env == "prod":
    from .prod import *  # noqa: F401, F403
else:
    from .dev import *  # noqa: F401, F403
