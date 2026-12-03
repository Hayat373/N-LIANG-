from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import ehit
from . import safety
from ..db import get_db
from ..models import Evidence
from ..vault import has_location, quality_check, sha256_hex, store_encrypted

router = APIRouter(prefix="/chat", tags=["ehit"])

PHOTO_TYPES = {"image/png", "image/jpeg", "image/webp", "image/gif"}
MAX_PHOTO_BYTES = 10 * 1024 * 1024
# chat photo kind -> evidence vault category
_CATEGORY = {"message_screenshot": "screenshot_messages", "injury": "injury_photo", "document": "document", "damaged_property": "damaged_property"}


@router.post("/photo")
async def send_photo(
    file: UploadFile = File(...),
    session_id: str | None = Form(None),
    caption: str = Form("", max_length=2000),
    ui_lang: str | None = Form(None, pattern="^(am|en|om|ti)$"),
    vault_id: str | None = Form(None, min_length=16, max_length=64),
    db: Session = Depends(get_db),
):
    """She shares a photo with Ehit. If vault_id is given, the original is also sealed in her vault."""
    content_type = (file.content_type or "").split(";")[0]
    if content_type not in PHOTO_TYPES:
        raise HTTPException(415, "Please send a photo (JPG, PNG, WEBP or GIF)")
    data = await file.read()
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(413, "Photo too large (max 10 MB)")

    local = {"quality": quality_check(data, content_type), "has_location": has_location(data, content_type)}
    result = ehit.chat_photo(session_id, data, content_type, caption.strip(), ui_lang, local, saving=bool(vault_id))

    result["saved_evidence"] = None
    if vault_id:
        photo = result.get("photo") or {}
        labels = photo.get("labels") or ["none"]
        ev = Evidence(
            vault_id=vault_id, filename=file.filename or "photo", content_type=content_type,
            size_bytes=len(data), sha256=sha256_hex(data), stored_path=store_encrypted(data),
            category=_CATEGORY.get(photo.get("kind", ""), "other"), labels=labels,
            extracted_text=photo.get("extracted_text", ""),
            summary_am=photo.get("what_it_shows", "") if result["language"] != "en" else "",
            summary_en=photo.get("summary_en", ""),
            quality=local["quality"], analysed_by=result["mode"],
            details={"injuries": photo.get("injuries", []), "what_it_shows": photo.get("what_it_shows", "")},
        )
        db.add(ev)
        db.commit()
        result["saved_evidence"] = {"id": ev.id, "sha256": ev.sha256}
    return result


class ChatIn(BaseModel):
    session_id: str | None = None
    message: str = Field(min_length=1, max_length=4000)
    ui_lang: str | None = Field(default=None, pattern="^(am|en|om|ti)$")
    circle_token: str | None = Field(default=None, max_length=64)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)


@router.post("")
def send(body: ChatIn, db: Session = Depends(get_db)):
    text = body.message.strip()
    circle = safety.code_word_hit(db, body.circle_token, text)
    if circle:
        # Silent SOS: alert her people, and answer with an ordinary-looking line.
        # The code word never reaches the AI or the conversation history.
        result = safety.fire(db, circle, "code_word", body.lat, body.lon)
        return ehit.quiet_reply(body.session_id, body.ui_lang, sos_sent=result.get("sent", 0) > 0 or result.get("debounced", False))
    return ehit.chat(body.session_id, text, ui_lang=body.ui_lang)


@router.post("/{session_id}/draft-report")
def draft(session_id: str):
    report = ehit.draft_report(session_id)
    if report is None:
        raise HTTPException(404, "No conversation to draft from")
    return report


class PlanIn(BaseModel):
    session_id: str | None = None
    lang: str = Field(default="am", pattern="^(am|en|om|ti)$")


@router.post("/safety-plan")
def plan(body: PlanIn):
    """Personal safety plan from what she shared (a sensible template without a conversation)."""
    return ehit.safety_plan(body.session_id, body.lang)


@router.delete("/{session_id}")
def forget(session_id: str):
    """ይህን ውይይት እርሳ - Forget this conversation."""
    return {"forgotten": ehit.forget(session_id)}
