"""Silent SOS and check-in timer.

She sets up, in advance and with clear consent, up to three trusted people, a code
word, a calculator SOS number and a PIN. Later, any silent trigger (the code word in
the Ehit chat, three taps on the logo, or the SOS number on the disguised calculator)
texts those people her location. Nothing changes on screen.

Check-in: "if I don't tap I'm safe by 21:00, alert them". A background thread on the
server sends the alert when the time passes, even if her phone is off or taken.
"""
import logging
import re
import secrets
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import sms
from ..db import SessionLocal, get_db
from ..models import SafetyCircle, SosAlert
from ..vault import decrypt_json, encrypt_json, keyed_hash

log = logging.getLogger("nuliang.safety")
router = APIRouter(prefix="/safety", tags=["silent sos"])

DEBOUNCE = timedelta(seconds=15)  # repeated taps within 15 s send one alert, not many
UNLOCK_CODE = "2026"  # the calculator's app code (frontend NEXT_PUBLIC_UNLOCK_CODE): must not double as SOS

_TEXT = {
    "am": {
        "head": "🆘 NÜLIANG ማንቂያ · {time}",
        "head_test": "NÜLIANG ሙከራ · {time}",
        "alert": "{name} አሁን እርዳታ ትፈልጋለች።{loc}\nበጥንቃቄ አግኟት፤ አደጋ ካለ ፖሊስ 991 ደውሉ።",
        "checkin_missed": "{name} በተስማማችሁበት ሰዓት ደህና መሆኗን አላረጋገጠችም።{loc}\nበጥንቃቄ አግኟት፤ አደጋ ካለ ፖሊስ 991 ደውሉ።",
        "test": "{name} የደህንነት ማንቂያዋን እየሞከረች ነው። ምንም ማድረግ አያስፈልግም።",
        "enrol": "NÜLIANG፦ {name} እንደ ታማኝ ሰው መርጣችኋለች። እርዳታ ብትፈልግ ማንቂያ ከዚህ ቁጥር ይደርሳችኋል። እባካችሁ ይህን በሚስጥር ያዙ።",
        "loc": "\n📍 ያለችበት ቦታ፦ {url}",
    },
    "en": {
        "head": "🆘 NÜLIANG alert · {time}",
        "head_test": "NÜLIANG test · {time}",
        "alert": "{name} needs help now.{loc}\nContact her carefully. If she is in danger, call police 991.",
        "checkin_missed": "{name} did not check in safe at the time she set.{loc}\nContact her carefully. If she is in danger, call police 991.",
        "test": "{name} is testing her safety alert. No action needed.",
        "enrol": "NÜLIANG: {name} chose you as a trusted person. If she ever needs help, an alert will come from this number. Please keep this private.",
        "loc": "\n📍 Her location: {url}",
    },
    # Afaan Oromoo and Tigrinya: best effort, needs native-speaker review
    "om": {
        "head": "🆘 Akeekkachiisa NÜLIANG · {time}",
        "head_test": "Yaalii NÜLIANG · {time}",
        "alert": "{name} amma gargaarsa barbaaddi.{loc}\nOf eeggannoon ishee qunnamaa; balaa yoo ta'e poolisii 991 bilbilaa.",
        "checkin_missed": "{name} yeroo murteessite nageenya ishee hin mirkaneessine.{loc}\nOf eeggannoon ishee qunnamaa; balaa yoo ta'e poolisii 991 bilbilaa.",
        "test": "{name} akeekkachiisa nageenyaa ishee yaalaa jirti. Wanti gochuu qabdan hin jiru.",
        "enrol": "NÜLIANG: {name} nama amanamaa ishee taasiftee isin filatteetti. Yoo gargaarsa barbaadde, akeekkachiisni lakkoofsa kana irraa dhufa. Maaloo iccitiin qabaa.",
        "loc": "\n📍 Bakki ishee: {url}",
    },
    "ti": {
        "head": "🆘 NÜLIANG መጠንቀቕታ · {time}",
        "head_test": "NÜLIANG ፈተነ · {time}",
        "alert": "{name} ሕጂ ሓገዝ ትደሊ ኣላ።{loc}\nብጥንቃቐ ርኸብዋ፤ ሓደጋ እንተሎ ፖሊስ 991 ደውሉ።",
        "checkin_missed": "{name} ኣብቲ ዝወሰነቶ ሰዓት ድሕንነታ ኣየረጋገጸትን።{loc}\nብጥንቃቐ ርኸብዋ፤ ሓደጋ እንተሎ ፖሊስ 991 ደውሉ።",
        "test": "{name} ናይ ድሕንነት መጠንቀቕታኣ ትፍትን ኣላ። ዝግበር የለን።",
        "enrol": "NÜLIANG፦ {name} ከም እሙን ሰብ መሪጻትኩም። ሓገዝ እንተ ደልያ ካብዚ ቁጽሪ መጠንቀቕታ ክመጸኩም እዩ። በጃኹም ብምስጢር ሓዝዎ።",
        "loc": "\n📍 ዘላቶ ቦታ፦ {url}",
    },
}
_ADDIS = ZoneInfo("Africa/Addis_Ababa")


def _clock(now: datetime) -> str:
    """Local Addis Ababa time on the message, so her people know when she sent it."""
    return now.astimezone(_ADDIS).strftime("%H:%M · %d %b")


def _aware(dt: datetime | None) -> datetime | None:
    """SQLite drops tzinfo on read: treat stored times as UTC."""
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def normalise_word(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text.lower())).strip()


def _by_token(db: Session, token: str) -> SafetyCircle:
    circle = db.scalar(select(SafetyCircle).where(SafetyCircle.token == token)) if token else None
    if not circle:
        raise HTTPException(404, "Safety circle not found")
    return circle


def _public(circle: SafetyCircle) -> dict:
    data = decrypt_json(circle.data_enc, {})
    due = _aware(circle.checkin_due_at)
    return {
        "token": circle.token,
        "sos_code": circle.sos_code,
        "name": data.get("name", ""),
        # names only: her people's numbers are never sent back to the phone
        "contacts": [c["name"] for c in data.get("contacts", [])],
        "alert_case_worker": circle.alert_case_worker,
        "checkin_due_at": due.isoformat() if due else None,
    }


def fire(db: Session, circle: SafetyCircle, trigger: str, lat: float | None = None, lon: float | None = None) -> dict:
    """Text every trusted person. Used by all triggers and by the check-in watcher."""
    now = datetime.now(timezone.utc)
    last = _aware(circle.last_alert_at)
    if trigger not in ("test", "checkin_missed") and last and now - last < DEBOUNCE:
        return {"sent": 0, "debounced": True}

    data = decrypt_json(circle.data_enc, {})
    t = _TEXT.get(data.get("lang", "am"), _TEXT["am"])
    loc = t["loc"].format(url=f"https://maps.google.com/?q={lat:.5f},{lon:.5f}") if lat is not None and lon is not None else ""
    key = "test" if trigger == "test" else "checkin_missed" if trigger == "checkin_missed" else "alert"
    head = t["head_test" if key == "test" else "head"].format(time=_clock(now))
    message = head + "\n" + t[key].format(name=data.get("name") or "—", loc=loc)

    results = []
    for c in data.get("contacts", []):
        status = sms.send(c["phone"], message, c.get("name", ""), circle=circle.id, kind=key)
        results.append({"to": sms.mask(c["phone"]), "name": c.get("name", ""), "status": status})

    db.add(SosAlert(
        circle_id=circle.id, trigger=trigger, lat=lat, lon=lon, sent=results,
        to_case_worker=circle.alert_case_worker and trigger != "test",
    ))
    if trigger != "test":
        circle.last_alert_at = now
    db.commit()
    log.info("SOS %s: %d/%d messages", trigger, sum(r["status"] != "failed" for r in results), len(results))
    return {"sent": sum(r["status"] != "failed" for r in results), "total": len(results)}


def code_word_hit(db: Session, token: str | None, text: str) -> SafetyCircle | None:
    """The circle whose code word appears in this chat message, if any."""
    if not token:
        return None
    circle = db.scalar(select(SafetyCircle).where(SafetyCircle.token == token))
    if not circle:
        return None
    word = normalise_word(decrypt_json(circle.data_enc, {}).get("code_word", ""))
    padded = f" {normalise_word(text)} "
    return circle if word and f" {word} " in padded else None


# ---------------------------------------------------------------- API

class Contact(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    phone: str = Field(min_length=6, max_length=20)


class CircleIn(BaseModel):
    name: str = Field(min_length=1, max_length=40, description="what her people call her")
    contacts: list[Contact] = Field(min_length=1, max_length=3)
    code_word: str = Field(min_length=3, max_length=40)
    pin: str = Field(pattern=r"^\d{4,6}$")
    sos_code: str = Field(default="999", pattern=r"^\d{3,6}$")
    alert_case_worker: bool = False
    her_phone: str = Field(default="", max_length=20)
    lang: Literal["am", "en", "om", "ti"] = "am"
    notify_contacts: bool = True


def _lookup(code_word: str, pin: str) -> str:
    return keyed_hash(f"circle:{normalise_word(code_word)}:{pin}")


@router.post("/circle")
def create(body: CircleIn, db: Session = Depends(get_db)):
    if not normalise_word(body.code_word):
        raise HTTPException(422, "code_word")
    if body.sos_code == UNLOCK_CODE:
        raise HTTPException(422, "sos_code_same_as_unlock")
    contacts = []
    for c in body.contacts:
        phone = sms.normalise(c.phone)
        if not phone:
            raise HTTPException(422, f"phone:{c.name}")
        contacts.append({"name": c.name.strip(), "phone": phone})
    lookup = _lookup(body.code_word, body.pin)
    if db.scalar(select(SafetyCircle).where(SafetyCircle.lookup == lookup)):
        raise HTTPException(409, "Choose a different code word or PIN")
    circle = SafetyCircle(
        token=secrets.token_urlsafe(32), lookup=lookup, sos_code=body.sos_code,
        alert_case_worker=body.alert_case_worker,
        data_enc=encrypt_json({
            "name": body.name.strip(), "contacts": contacts, "code_word": body.code_word.strip(),
            "lang": body.lang, "her_phone": sms.normalise(body.her_phone) or "",
        }),
    )
    db.add(circle)
    db.commit()
    if body.notify_contacts:
        msg = _TEXT[body.lang]["enrol"].format(name=body.name.strip())
        for c in contacts:
            sms.send(c["phone"], msg, c["name"], circle=circle.id, kind="enrol")
    return _public(circle)


class UnlockIn(BaseModel):
    code_word: str = Field(min_length=1, max_length=40)
    pin: str = Field(pattern=r"^\d{4,6}$")


@router.post("/unlock")
def unlock(body: UnlockIn, db: Session = Depends(get_db)):
    circle = db.scalar(select(SafetyCircle).where(SafetyCircle.lookup == _lookup(body.code_word, body.pin)))
    if not circle:
        raise HTTPException(404, "Not found")
    return _public(circle)


class TokenIn(BaseModel):
    token: str = Field(min_length=16, max_length=64)


class SosIn(TokenIn):
    trigger: Literal["code_word", "tap", "calculator", "test"] = "tap"
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)


@router.post("/sos")
def sos(body: SosIn, db: Session = Depends(get_db)):
    return fire(db, _by_token(db, body.token), body.trigger, body.lat, body.lon)


class CheckinIn(TokenIn):
    minutes: int = Field(ge=1, le=24 * 60)


@router.post("/checkin")
def start_checkin(body: CheckinIn, db: Session = Depends(get_db)):
    circle = _by_token(db, body.token)
    circle.checkin_due_at = datetime.now(timezone.utc) + timedelta(minutes=body.minutes)
    db.commit()
    return _public(circle)


@router.post("/checkin/safe")
def safe(body: TokenIn, db: Session = Depends(get_db)):
    circle = _by_token(db, body.token)
    circle.checkin_due_at = None
    db.commit()
    return _public(circle)


@router.post("/status")
def status(body: TokenIn, db: Session = Depends(get_db)):
    return _public(_by_token(db, body.token))


@router.post("/delete")
def delete(body: TokenIn, db: Session = Depends(get_db)):
    db.delete(_by_token(db, body.token))
    db.commit()
    return {"deleted": True}


@router.get("/outbox")
def outbox():
    """Demo mode only: the messages her people would have received (shown on /sms)."""
    if sms.live():
        raise HTTPException(404)
    return [{k: v for k, v in m.items() if k != "circle"} for m in sms.OUTBOX]


@router.post("/outbox/mine")
def my_outbox(body: TokenIn, db: Session = Depends(get_db)):
    """Demo mode only: just the messages HER circle sent (the phone shown on her SOS screen)."""
    if sms.live():
        raise HTTPException(404)
    circle = _by_token(db, body.token)
    return [{k: v for k, v in m.items() if k != "circle"} for m in sms.OUTBOX if m.get("circle") == circle.id]


# ---------------------------------------------------------------- check-in watcher

def check_due_now() -> int:
    """Send alerts for every check-in whose time has passed. Returns how many fired."""
    fired = 0
    with SessionLocal() as db:
        now = datetime.now(timezone.utc)
        for circle in db.scalars(select(SafetyCircle).where(SafetyCircle.checkin_due_at.is_not(None))).all():
            if _aware(circle.checkin_due_at) <= now:
                circle.checkin_due_at = None
                fire(db, circle, "checkin_missed")
                fired += 1
    return fired


def _watch_checkins(interval: float = 5.0) -> None:
    while True:
        time.sleep(interval)
        try:
            check_due_now()
        except Exception:
            log.exception("check-in watcher error")


def start_watcher() -> None:
    threading.Thread(target=_watch_checkins, daemon=True, name="checkin-watcher").start()
