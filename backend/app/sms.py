"""Sending SMS to her trusted people.

With SMS_PROVIDER=africastalking (plus AT_USERNAME and AT_API_KEY) messages go out
through Africa's Talking, which serves Ethiopian numbers. Without it the app runs in
DEMO mode: nothing leaves the server, and messages appear on the demo phone at /sms
so the flow can be shown live.

Phone numbers are never logged.
"""
import json
import logging
import os
import re
import urllib.parse
import urllib.request
from collections import deque
from datetime import datetime, timezone

log = logging.getLogger("nuliang.sms")

PROVIDER = os.getenv("SMS_PROVIDER", "demo").lower()
_AT_USER = os.getenv("AT_USERNAME", "")
_AT_KEY = os.getenv("AT_API_KEY", "")
_AT_FROM = os.getenv("AT_SENDER_ID", "")
_AT_URL = (
    "https://api.sandbox.africastalking.com/version1/messaging"
    if _AT_USER == "sandbox"
    else "https://api.africastalking.com/version1/messaging"
)

# demo outbox: memory only, newest last
OUTBOX: deque[dict] = deque(maxlen=60)


def live() -> bool:
    return PROVIDER == "africastalking" and bool(_AT_USER and _AT_KEY)


def normalise(phone: str) -> str | None:
    """Ethiopian numbers in any common form -> +2519XXXXXXXX / +2517XXXXXXXX. Others kept if E.164-like."""
    digits = re.sub(r"[^\d+]", "", phone or "")
    if re.fullmatch(r"0[79]\d{8}", digits):
        return "+251" + digits[1:]
    if re.fullmatch(r"[79]\d{8}", digits):
        return "+251" + digits
    if re.fullmatch(r"251[79]\d{8}", digits):
        return "+" + digits
    if re.fullmatch(r"\+\d{9,15}", digits):
        return digits
    return None


def mask(phone: str) -> str:
    return phone[:4] + "•••" + phone[-3:] if len(phone) > 7 else "•••"


def send(to: str, message: str, to_name: str = "", circle: int | None = None, kind: str = "alert") -> str:
    """Send one SMS. Returns 'sent', 'demo' or 'failed'. Never raises.
    `circle` and `kind` only label the demo outbox, so each phone shows only her own messages."""
    if not live():
        OUTBOX.append({
            "to": mask(to), "to_name": to_name, "message": message, "kind": kind, "circle": circle,
            "at": datetime.now(timezone.utc).isoformat(),
        })
        return "demo"
    body = {"username": _AT_USER, "to": to, "message": message}
    if _AT_FROM:
        body["from"] = _AT_FROM
    req = urllib.request.Request(
        _AT_URL,
        data=urllib.parse.urlencode(body).encode(),
        headers={"apiKey": _AT_KEY, "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read())
        recipients = data.get("SMSMessageData", {}).get("Recipients", [])
        ok = any(r.get("status") == "Success" for r in recipients)
        return "sent" if ok else "failed"
    except Exception as e:  # network down, bad key...: report, never crash the SOS flow
        log.warning("SMS send failed: %s", type(e).__name__)
        return "failed"
