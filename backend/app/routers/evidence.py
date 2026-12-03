from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import evidence_ai
from ..pack import build_pack
from ..db import get_db
from ..models import Evidence
from ..vault import delete_stored, load_decrypted, quality_check, sha256_hex, store_encrypted, strip_metadata

router = APIRouter(prefix="/evidence", tags=["evidence vault"])

MAX_BYTES = 15 * 1024 * 1024
ALLOWED = {"image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain", "audio/webm", "audio/mpeg", "audio/ogg"}


def _public(e: Evidence) -> dict:
    return {
        "id": e.id, "filename": e.filename, "content_type": e.content_type, "size_bytes": e.size_bytes,
        "sha256": e.sha256, "uploaded_at": e.uploaded_at, "category": e.category, "labels": e.labels,
        "extracted_text": e.extracted_text, "summary_am": e.summary_am, "summary_en": e.summary_en,
        "quality": e.quality, "analysed_by": e.analysed_by,
    }


@router.post("")
async def upload(
    vault_id: str = Form(..., min_length=16, max_length=64),
    note: str = Form(""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content_type = (file.content_type or "").split(";")[0]
    if content_type not in ALLOWED:
        raise HTTPException(415, f"Unsupported file type {content_type}")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File too large (max 15 MB)")

    digest = sha256_hex(data)  # hash of the ORIGINAL bytes, before anything else
    quality = quality_check(data, content_type)
    reading, mode = evidence_ai.analyse(data, content_type, note)
    ev = Evidence(
        vault_id=vault_id, filename=file.filename or "evidence", content_type=content_type,
        size_bytes=len(data), sha256=digest, stored_path=store_encrypted(data),
        category=reading.category, labels=list(reading.labels), extracted_text=reading.extracted_text,
        summary_am=reading.summary_am, summary_en=reading.summary_en, quality=quality, analysed_by=mode,
        details={"injuries": [i.model_dump() for i in reading.injuries], "platform": reading.platform, "message_dates": reading.message_dates},
    )
    db.add(ev)
    db.commit()
    return _public(ev)


class PackIn(BaseModel):
    vault_id: str = Field(min_length=16, max_length=64)
    report: dict | None = None  # her current draft, if she wants it in the pack


@router.post("/pack")
def pack(body: PackIn, db: Session = Depends(get_db)):
    """One PDF for a lawyer or court: report, evidence timeline, injury timeline, fingerprints."""
    items = db.scalars(select(Evidence).where(Evidence.vault_id == body.vault_id)).all()
    if not items and not body.report:
        raise HTTPException(404, "Nothing to put in the pack yet")
    pdf = build_pack(list(items), body.report, load_decrypted)
    return Response(pdf, media_type="application/pdf", headers={
        "Content-Disposition": 'attachment; filename="evidence-pack.pdf"', "Cache-Control": "no-store",
    })


@router.get("/vault/{vault_id}")
def timeline(vault_id: str, db: Session = Depends(get_db)):
    items = db.scalars(select(Evidence).where(Evidence.vault_id == vault_id).order_by(Evidence.uploaded_at)).all()
    return [_public(e) for e in items]


@router.get("/{evidence_id}/verify")
def verify(evidence_id: int, vault_id: str, db: Session = Depends(get_db)):
    """Re-hash the stored file to prove it has not changed since upload."""
    ev = db.get(Evidence, evidence_id)
    if not ev or ev.vault_id != vault_id:
        raise HTTPException(404)
    current = sha256_hex(load_decrypted(ev.stored_path))
    return {"sha256_at_upload": ev.sha256, "sha256_now": current, "intact": current == ev.sha256, "uploaded_at": ev.uploaded_at}


@router.get("/{evidence_id}/shared-copy")
def shared_copy(evidence_id: int, vault_id: str, db: Session = Depends(get_db)):
    """A copy with location/device metadata removed. The sealed original stays in the vault."""
    ev = db.get(Evidence, evidence_id)
    if not ev or ev.vault_id != vault_id:
        raise HTTPException(404)
    data = strip_metadata(load_decrypted(ev.stored_path), ev.content_type)
    return Response(content=data, media_type=ev.content_type, headers={"Cache-Control": "no-store"})


@router.delete("/{evidence_id}")
def remove(evidence_id: int, vault_id: str, db: Session = Depends(get_db)):
    ev = db.get(Evidence, evidence_id)
    if not ev or ev.vault_id != vault_id or ev.case_id is not None:
        raise HTTPException(404)
    delete_stored(ev.stored_path)
    db.delete(ev)
    db.commit()
    return {"deleted": True}
