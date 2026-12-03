"""Case-worker dashboard API (the professional side of NÜLIANG).

Shows ONLY cases where she consented to share with a case worker, most urgent first,
with the warning signs and the words that triggered them. Every action a worker takes
is written into the case's tamper-evident history, which she sees in "Track my case".

Sign-in: one staff passcode (WORKER_PASSCODE) -> a signed token valid for 12 hours.
A real deployment would use individual staff accounts; the token design stays the same.
"""
import hmac
import logging
import os
import time
from datetime import timezone
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import sms
from ..db import get_db
from ..models import Case, Evidence, SafetyCircle, SosAlert
from ..pack import build_pack
from ..vault import decrypt_json, keyed_hash, load_decrypted, sha256_hex, strip_metadata
from .cases import add_event, verify_chain

log = logging.getLogger("nuliang.worker")
router = APIRouter(prefix="/worker", tags=["case worker"])

_PASSCODE = os.getenv("WORKER_PASSCODE", "")
DEMO_PASSCODE = "demo-worker-2026"
if not _PASSCODE:
    log.warning("WORKER_PASSCODE is not set: the case-worker dashboard uses the demo passcode '%s'. "
                "Set WORKER_PASSCODE in backend/.env before real use.", DEMO_PASSCODE)
TOKEN_HOURS = 12
_RISK_ORDER = {"severe": 3, "elevated": 2, "watch": 1, "none": 0}


def _sign(exp: int) -> str:
    return f"{exp}.{keyed_hash(f'worker:{exp}')}"


def require_worker(authorization: str = Header(default="")) -> None:
    token = authorization.removeprefix("Bearer ").strip()
    exp, _, sig = token.partition(".")
    if not exp.isdigit() or int(exp) < time.time() or not hmac.compare_digest(_sign(int(exp)), token):
        raise HTTPException(401, "Sign in again")


class LoginIn(BaseModel):
    passcode: str = Field(min_length=1, max_length=200)


@router.post("/login")
def login(body: LoginIn):
    expected = _PASSCODE or DEMO_PASSCODE
    if not hmac.compare_digest(body.passcode.encode(), expected.encode()):
        time.sleep(0.5)  # slow down guessing
        raise HTTPException(401, "Wrong passcode")
    return {"token": _sign(int(time.time()) + TOKEN_HOURS * 3600), "demo": not _PASSCODE}


def _iso(dt):
    return (dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt).isoformat()


def _shared(db: Session, reference: str) -> Case:
    case = db.scalar(select(Case).where(Case.reference == reference))
    # consent is enforced here: a case she did not share does not exist for workers
    if not case or not (case.consent or {}).get("share_with_case_worker"):
        raise HTTPException(404)
    return case


@router.get("/cases", dependencies=[Depends(require_worker)])
def queue(db: Session = Depends(get_db)):
    cases = [c for c in db.scalars(select(Case)).all() if (c.consent or {}).get("share_with_case_worker")]

    def row(c: Case) -> dict:
        risk = (c.report or {}).get("risk") or {}
        return {
            "reference": c.reference, "path": c.path, "status": c.status, "urgency": c.urgency,
            "created_at": _iso(c.created_at), "risk_level": risk.get("level", "none"),
            "signals": [s.get("label_en") or s.get("code") for s in risk.get("signals", [])],
            "abuse_types": (c.report or {}).get("abuse_types", []),
            "evidence_count": len(c.evidence), "has_contact": bool(c.contact_enc),
            "summary": (c.report or {}).get("summary_en", "")[:240],
        }

    rows = [row(c) for c in cases]
    # triage: urgent first, then highest risk, then whoever has waited longest; closed cases last
    rows.sort(key=lambda r: (r["status"] == "closed", r["urgency"] != "high", -_RISK_ORDER.get(r["risk_level"], 0), r["created_at"]))
    return rows


@router.get("/cases/{reference}", dependencies=[Depends(require_worker)])
def detail(reference: str, db: Session = Depends(get_db)):
    c = _shared(db, reference)
    return {
        "reference": c.reference, "path": c.path, "status": c.status, "urgency": c.urgency,
        "created_at": _iso(c.created_at), "report": c.report, "consent": c.consent,
        "contact": decrypt_json(c.contact_enc or "", None),
        "history": [{"kind": e.kind, "detail": e.detail, "at": _iso(e.created_at), "hash": e.hash} for e in c.events],
        "history_intact": verify_chain(c),
        "evidence": [{
            "id": e.id, "category": e.category, "labels": e.labels, "sha256": e.sha256, "content_type": e.content_type,
            "uploaded_at": _iso(e.uploaded_at), "summary_am": e.summary_am, "summary_en": e.summary_en,
            "extracted_text": e.extracted_text, "details": e.details or {}, "analysed_by": e.analysed_by,
        } for e in sorted(c.evidence, key=lambda e: e.uploaded_at)],
    }


class StatusIn(BaseModel):
    status: Literal["in_review", "contacted", "referred", "closed"]
    note: str = Field(default="", max_length=300)


@router.post("/cases/{reference}/status", dependencies=[Depends(require_worker)])
def set_status(reference: str, body: StatusIn, db: Session = Depends(get_db)):
    c = _shared(db, reference)
    c.status = body.status
    add_event(db, c, f"status_{body.status}", body.note.strip())
    db.commit()
    return {"status": c.status}


@router.post("/cases/{reference}/call", dependencies=[Depends(require_worker)])
def log_call(reference: str, db: Session = Depends(get_db)):
    """Audit trail: a worker opened her number to call. She sees this in her history."""
    c = _shared(db, reference)
    if not c.contact_enc:
        raise HTTPException(404)
    add_event(db, c, "call_started", "case worker started a safe call")
    db.commit()
    return {"ok": True}


@router.get("/cases/{reference}/evidence/{evidence_id}", dependencies=[Depends(require_worker)])
def evidence_file(reference: str, evidence_id: int, db: Session = Depends(get_db)):
    c = _shared(db, reference)
    ev = db.get(Evidence, evidence_id)
    if not ev or ev.case_id != c.id:
        raise HTTPException(404)
    data = load_decrypted(ev.stored_path)
    # workers see the copy without location/device data
    return Response(strip_metadata(data, ev.content_type), media_type=ev.content_type, headers={"Cache-Control": "no-store"})


@router.get("/cases/{reference}/evidence/{evidence_id}/verify", dependencies=[Depends(require_worker)])
def evidence_verify(reference: str, evidence_id: int, db: Session = Depends(get_db)):
    c = _shared(db, reference)
    ev = db.get(Evidence, evidence_id)
    if not ev or ev.case_id != c.id:
        raise HTTPException(404)
    return {"intact": sha256_hex(load_decrypted(ev.stored_path)) == ev.sha256}


@router.get("/cases/{reference}/pack", dependencies=[Depends(require_worker)])
def case_pack(reference: str, db: Session = Depends(get_db)):
    c = _shared(db, reference)
    pdf = build_pack(list(c.evidence), c.report, load_decrypted, reference=c.reference)
    add_event(db, c, "pack_downloaded", "evidence pack generated by case worker")
    db.commit()
    return Response(pdf, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="evidence-pack-{c.reference}.pdf"', "Cache-Control": "no-store",
    })


@router.get("/alerts", dependencies=[Depends(require_worker)])
def alerts(db: Session = Depends(get_db)):
    """Silent SOS alerts from survivors who chose 'also alert a case worker'."""
    out = []
    for a in db.scalars(select(SosAlert).where(SosAlert.to_case_worker.is_(True)).order_by(SosAlert.id.desc()).limit(30)).all():
        data = decrypt_json(a.circle.data_enc, {}) if a.circle else {}
        out.append({
            "id": a.id, "trigger": a.trigger, "at": _iso(a.created_at), "handled": a.handled,
            "name": data.get("name", ""), "phone": data.get("her_phone", ""),
            "location": f"https://maps.google.com/?q={a.lat:.5f},{a.lon:.5f}" if a.lat is not None and a.lon is not None else None,
            "contacts_alerted": sum(1 for s in a.sent if s.get("status") != "failed"),
        })
    return out


@router.post("/alerts/{alert_id}/handled", dependencies=[Depends(require_worker)])
def alert_handled(alert_id: int, db: Session = Depends(get_db)):
    a = db.get(SosAlert, alert_id)
    if not a or not a.to_case_worker:
        raise HTTPException(404)
    a.handled = True
    db.commit()
    return {"handled": True}


@router.get("/info", dependencies=[Depends(require_worker)])
def info(db: Session = Depends(get_db)):
    return {"sms": "live" if sms.live() else "demo", "circles": len(db.scalars(select(SafetyCircle.id)).all())}
