"""Encrypted evidence vault: Fernet (AES-128-CBC + HMAC) at rest, SHA-256 integrity."""
import hashlib
import hmac
import json
import os
import io
import secrets

from cryptography.fernet import Fernet
from PIL import Image, ImageFilter, ImageStat

from .config import STORAGE_DIR, VAULT_KEY_FILE



def _load_key() -> bytes:
    env_key = os.getenv("VAULT_KEY")
    if env_key:
        return env_key.encode()
    if VAULT_KEY_FILE.exists():
        return VAULT_KEY_FILE.read_bytes().strip()
    key = Fernet.generate_key()
    VAULT_KEY_FILE.write_bytes(key)
    VAULT_KEY_FILE.chmod(0o600)
    return key


_key = _load_key()
_fernet = Fernet(_key)


def encrypt_json(value) -> str:
    """Small private records (trusted contacts, a safe phone number) encrypted at rest."""
    return _fernet.encrypt(json.dumps(value, ensure_ascii=False).encode()).decode()


def decrypt_json(token: str, default=None):
    if not token:
        return default
    try:
        return json.loads(_fernet.decrypt(token.encode()))
    except Exception:
        return default


def keyed_hash(text: str) -> str:
    """HMAC with the server key: lets us find a record by a secret without storing the secret."""
    return hmac.new(_key, text.encode(), hashlib.sha256).hexdigest()


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def store_encrypted(data: bytes) -> str:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    name = secrets.token_hex(16) + ".enc"
    (STORAGE_DIR / name).write_bytes(_fernet.encrypt(data))
    return name


def load_decrypted(name: str) -> bytes:
    return _fernet.decrypt((STORAGE_DIR / name).read_bytes())


def delete_stored(name: str) -> None:
    path = STORAGE_DIR / name
    if path.exists():
        path.unlink()


def strip_metadata(data: bytes, content_type: str) -> bytes:
    """Return a copy of an image with EXIF/GPS/device data removed (for sharing)."""
    if not content_type.startswith("image/"):
        return data
    img = Image.open(io.BytesIO(data))
    clean = Image.new(img.mode, img.size)
    clean.putdata(list(img.getdata()))
    out = io.BytesIO()
    fmt = "PNG" if img.format == "PNG" else "JPEG"
    if fmt == "JPEG" and clean.mode not in ("RGB", "L"):
        clean = clean.convert("RGB")
    clean.save(out, format=fmt)
    return out.getvalue()


def has_location(data: bytes, content_type: str) -> bool:
    """True if the image carries GPS coordinates in its EXIF data (could reveal where she is)."""
    if not content_type.startswith("image/"):
        return False
    try:
        gps = Image.open(io.BytesIO(data)).getexif().get_ifd(0x8825)  # GPSInfo IFD
    except Exception:
        return False
    # 2 = latitude, 4 = longitude
    return bool(gps) and (2 in gps or 4 in gps)


def quality_check(data: bytes, content_type: str) -> dict:
    """Simple checks: is the photo too dark, or too blurred to be useful?"""
    if not content_type.startswith("image/"):
        return {"ok": True, "issues": []}
    try:
        img = Image.open(io.BytesIO(data)).convert("L")
    except Exception:
        return {"ok": False, "issues": ["unreadable"]}
    img.thumbnail((800, 800))
    brightness = ImageStat.Stat(img).mean[0]
    edges = img.filter(ImageFilter.FIND_EDGES)
    sharpness = ImageStat.Stat(edges).var[0]
    issues = []
    if brightness < 40:
        issues.append("too_dark")
    if sharpness < 60:
        issues.append("blurry")
    return {
        "ok": not issues,
        "issues": issues,
        "brightness": round(brightness, 1),
        "sharpness": round(sharpness, 1),
    }
