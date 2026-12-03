import hashlib
import hmac
import json
import re
import secrets
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Case, CaseEvent, Evidence
from ..vault import delete_stored, encrypt_json

router = APIRouter(prefix="/cases", tags=["cases"])

_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I confusion when read aloud


def _new_reference() -> str:
    return f"NL-{datetime.now().year}-" + "".join(secrets.choice(_ALPHABET) for _ in range(6))


def _hash_pin(pin: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt, 200_000)
    return salt.hex() + ":" + digest.hex()


def _check_pin(pin: str, stored: str) -> bool:
    salt_hex, _ = stored.split(":")
    return hmac.compare_digest(_hash_pin(pin, bytes.fromhex(salt_hex)), stored)


def _ts(dt: datetime) -> str:
    """Canonical UTC timestamp for hashing (SQLite drops tzinfo on read)."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt.isoformat()


def add_event(db: Session, case: Case, kind: str, detail: str = "") -> CaseEvent:
    last = db.scalar(select(CaseEvent).where(CaseEvent.case_id == case.id).order_by(CaseEvent.id.desc()))
    prev_hash = last.hash if last else "0" * 64
    created = datetime.now(timezone.utc)
    payload = json.dumps([case.reference, kind, detail, _ts(created), prev_hash], ensure_ascii=False)
    event = CaseEvent(
        case_id=case.id, kind=kind, detail=detail, created_at=created,
        prev_hash=prev_hash, hash=hashlib.sha256(payload.encode()).hexdigest(),
    )
    db.add(event)
    db.flush()  # the next event must see this one to chain its hash
    return event


def verify_chain(case: Case) -> bool:
    prev = "0" * 64
    for e in case.events:
        payload = json.dumps([case.reference, e.kind, e.detail, _ts(e.created_at), prev], ensure_ascii=False)
        if e.prev_hash != prev or hashlib.sha256(payload.encode()).hexdigest() != e.hash:
            return False
        prev = e.hash
    return True


class Consent(BaseModel):
    share_with_case_worker: bool = True
    share_with_hr: bool = False
    share_with_police: bool = False


class SafeContact(BaseModel):
    """How a case worker can reach her without putting her at risk."""
    phone: str = Field(min_length=6, max_length=20)
    safe_times: str = Field(default="", max_length=120)
    voicemail_ok: bool = False
    sms_ok: bool = False
    if_someone_else_answers: str = Field(default="", max_length=160)


class CaseIn(BaseModel):
    path: Literal["informal", "workplace", "police"]
    report: dict
    pin: str = Field(min_length=4, max_length=12, pattern=r"^\d+$")
    vault_id: str | None = None
    evidence_ids: list[int] = []
    consent: Consent = Consent()
    contact: SafeContact | None = None


@router.post("")
def submit(body: CaseIn, db: Session = Depends(get_db)):
    if body.path == "police" and not body.consent.share_with_police:
        raise HTTPException(400, "A police report needs her explicit consent to share with police")
    if body.path == "workplace" and not body.consent.share_with_hr:
        raise HTTPException(400, "A workplace complaint needs her explicit consent to share with HR")
    risk = body.report.get("risk") or {}
    # explainable risk signals (strangulation, weapon, threats to kill...) also move a case up
    urgent = bool(body.report.get("immediate_danger")) or risk.get("level") == "severe"
    case = Case(
        reference=_new_reference(), pin_hash=_hash_pin(body.pin), path=body.path,
        urgency="high" if urgent else "normal", report=body.report, consent=body.consent.model_dump(),
        # only if she shares with a case worker, and only encrypted
        contact_enc=encrypt_json(body.contact.model_dump()) if body.contact and body.consent.share_with_case_worker else "",
    )
    db.add(case)
    db.flush()
    add_event(db, case, "submitted", f"path={body.path}; urgency={case.urgency}")
    if urgent:
        codes = ", ".join(sig.get("code", "") for sig in risk.get("signals", []))
        add_event(db, case, "flagged_urgent", "moved to top of case worker queue" + (f"; risk signals: {codes}" if codes else ""))
    if body.evidence_ids and body.vault_id:
        items = db.scalars(select(Evidence).where(Evidence.id.in_(body.evidence_ids), Evidence.vault_id == body.vault_id)).all()
        for ev in items:
            ev.case_id = case.id
            add_event(db, case, "evidence_attached", f"evidence #{ev.id} sha256={ev.sha256}")
    if body.path == "workplace":
        add_event(db, case, "sent_to_hr", "sent to authorised HR contact; acknowledgement due in 5 working days")
    db.commit()
    return {"reference": case.reference, "urgency": case.urgency, "status": case.status}


def _find(db: Session, reference: str) -> Case | None:
    """Forgiving lookup: she may type it in lowercase, with spaces, without dashes,
    or only the last 6 characters (the part read aloud to her)."""
    raw = re.sub(r"[^A-Z0-9]", "", reference.upper())
    m = re.fullmatch(r"(?:NL)?(\d{4})?([A-Z0-9]{6})", raw)
    if not m:
        return None
    year, code = m.groups()
    if year:
        return db.scalar(select(Case).where(Case.reference == f"NL-{year}-{code}"))
    found = db.scalars(select(Case).where(Case.reference.like(f"NL-%-{code}"))).all()
    return found[0] if len(found) == 1 else None


class TrackIn(BaseModel):
    reference: str
    pin: str


@router.post("/track")
def track(body: TrackIn, db: Session = Depends(get_db)):
    case = _find(db, body.reference)
    if not case or not _check_pin(body.pin.strip(), case.pin_hash):
        raise HTTPException(404, "Case not found or wrong PIN")
    return {
        "reference": case.reference,
        "path": case.path,
        "status": case.status,
        "urgency": case.urgency,
        "created_at": case.created_at,
        "report": case.report,
        "history": [{"kind": e.kind, "detail": e.detail, "at": e.created_at, "hash": e.hash} for e in case.events],
        "history_intact": verify_chain(case),
        "evidence": [{"id": e.id, "category": e.category, "labels": e.labels, "sha256": e.sha256, "uploaded_at": e.uploaded_at} for e in case.evidence],
    }


@router.post("/delete")
def delete_case(body: TrackIn, db: Session = Depends(get_db)):
    """One-tap 'delete my case and all its data'."""
    case = _find(db, body.reference)
    if not case or not _check_pin(body.pin.strip(), case.pin_hash):
        raise HTTPException(404, "Case not found or wrong PIN")
    for ev in case.evidence:
        delete_stored(ev.stored_path)
        db.delete(ev)
    for e in case.events:
        db.delete(e)
    db.delete(case)
    db.commit()
    return {"deleted": True}
