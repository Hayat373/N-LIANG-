"""Runtime settings, read from environment variables (or backend/.env)."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(__file__).resolve().parent / "data"


def _load_dotenv() -> None:
    env_file = BASE_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()

APP_NAME = "NÜLIANG"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'nuliang.db'}")
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", BASE_DIR / "storage"))
VAULT_KEY_FILE = BASE_DIR / ".vault_key"

# Claude model used for Ehit, report drafting, evidence reading and CV building.
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")
# Set AI_MODE=offline to force the rule-based fallback even when a key is present
# (useful if the venue Wi-Fi fails during the demo).
AI_MODE = os.getenv("AI_MODE", "auto")

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
