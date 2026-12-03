from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import ehit

router = APIRouter(prefix="/chat", tags=["ehit"])


class ChatIn(BaseModel):
    session_id: str | None = None
    message: str = Field(min_length=1, max_length=4000)
    ui_lang: str | None = Field(default=None, pattern="^(am|en|om|ti)$")


@router.post("")
def send(body: ChatIn):
    return ehit.chat(body.session_id, body.message.strip(), ui_lang=body.ui_lang)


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
