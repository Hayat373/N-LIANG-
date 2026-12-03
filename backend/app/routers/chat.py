from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import ehit

router = APIRouter(prefix="/chat", tags=["ehit"])


class ChatIn(BaseModel):
    session_id: str | None = None
    message: str = Field(min_length=1, max_length=4000)


@router.post("")
def send(body: ChatIn):
    return ehit.chat(body.session_id, body.message.strip())


@router.post("/{session_id}/draft-report")
def draft(session_id: str):
    report = ehit.draft_report(session_id)
    if report is None:
        raise HTTPException(404, "No conversation to draft from")
    return report


@router.delete("/{session_id}")
def forget(session_id: str):
    """ይህን ውይይት እርሳ - Forget this conversation."""
    return {"forgotten": ehit.forget(session_id)}
