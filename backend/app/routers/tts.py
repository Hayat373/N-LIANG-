from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .. import tts

router = APIRouter(prefix="/tts", tags=["voice"])


class SpeakIn(BaseModel):
    text: str = Field(min_length=1, max_length=1500)
    lang: str = Field(pattern="^(am|om|ti)$")


@router.get("")
def status():
    return {"available": tts.available(), "languages": list(tts.MODELS)}


@router.post("")
def speak(body: SpeakIn):
    """Read Ehit's words aloud with a natural local voice. Nothing is stored."""
    if not tts.available():
        raise HTTPException(503, "Local voice not installed")
    try:
        audio = tts.synthesize(body.text, body.lang)
    except Exception as e:  # never break the app over read-aloud
        tts.log.exception("TTS failed")
        raise HTTPException(503, "Voice unavailable") from e
    return Response(content=audio, media_type="audio/wav", headers={"Cache-Control": "no-store"})
