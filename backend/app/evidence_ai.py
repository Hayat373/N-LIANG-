"""Evidence reading: Claude vision reads screenshots/photos (Amharic + English OCR),
categorises them and labels online-abuse content. Offline: keyword labelling of
any description she types.

Vision is used ONLY on evidence she chooses to upload, never to identify people.
"""
import re
from typing import Literal

from pydantic import BaseModel, Field

from .ehit import InjuryNote
from .llm import image_block, structured

Category = Literal["screenshot_messages", "injury_photo", "damaged_property", "document", "other"]
Label = Literal["threat", "blackmail_sextortion", "insult", "stalking", "private_image_sharing", "harassment", "none"]


class EvidenceReading(BaseModel):
    category: Category
    labels: list[Label]
    extracted_text: str = Field(description="all readable text, verbatim, in its original script; empty if none")
    summary_am: str = Field(description="one or two plain Amharic sentences describing the evidence")
    summary_en: str = Field(description="one or two neutral English sentences describing the evidence")
    platform: str = Field(description="Telegram, Facebook, SMS, TikTok, other, or unknown")
    message_dates: list[str] = Field(description="dates/times visible in the evidence, as written")
    injuries: list[InjuryNote] = Field(description="for injury photos: one neutral note per visible injury (in Amharic); empty otherwise")


VISION_PROMPT = """You help a survivor of gender-based violence organise evidence she chose to upload into her private, encrypted vault.

- Read all text in the image exactly as written (Amharic Ge'ez script and English, often mixed). Do not translate inside extracted_text.
- Categorise the evidence. For screenshots of messages, label the abusive content: threat, blackmail_sextortion, insult, stalking, private_image_sharing, harassment, or none.
- Describe what the evidence shows neutrally. Do NOT judge whether the abuse is real or how serious it is legally. Do NOT try to identify any person from faces.
- If an image shows nudity, do not describe it in detail: say it is a private image.
- Injury photos: like a careful nurse's notes, record each visible injury (body area, colour/shape, rough size if a reference object is visible). Do not diagnose, guess the cause, or estimate a bruise's age."""

_LABEL_PATTERNS = {
    "threat": r"እገድል|ልገድል|እገልሻለሁ|አጠፋሻለሁ|ታያለሽ|ትቀጫለሽ|kill|hurt you|you will see|destroy you",
    "blackmail_sextortion": r"ፎቶሽን|ምስልሽን|ቪዲዮሽን.*(እለቃ|አሰራጫ|እልካ)|ገንዘብ.*ካልላክሽ|send money|or i will post|leak",
    "insult": r"ደደብ|ሸርሙጣ|ውሻ|stupid|bitch|whore|idiot",
    "stalking": r"የት እንዳለሽ|እከታተል|አያለሁሽ|i know where|watching you|following you",
    "private_image_sharing": r"ራቁት|nude|naked|posted your photo",
}


def keyword_labels(text: str) -> list[str]:
    lowered = text.lower()
    labels = [lab for lab, pat in _LABEL_PATTERNS.items() if re.search(pat, lowered)]
    return labels or ["none"]


def analyse(data: bytes, content_type: str, note: str = "") -> tuple[EvidenceReading, str]:
    if content_type in ("image/png", "image/jpeg", "image/webp", "image/gif"):
        text = "Read and organise this evidence."
        if note:
            text += f"\n<her_note>{note}</her_note>"
        result = structured(
            system=VISION_PROMPT,
            messages=[{"role": "user", "content": [image_block(data, content_type), {"type": "text", "text": text}]}],
            schema=EvidenceReading,
            effort="low",
        )
        if result is not None:
            return result, "ai"

    # offline: use her typed note (or text file content) for labels
    text = note
    if content_type.startswith("text/"):
        text = data.decode("utf-8", errors="ignore") + "\n" + note
    labels = keyword_labels(text)
    category: Category = "screenshot_messages" if labels != ["none"] else (
        "document" if content_type == "application/pdf" or content_type.startswith("text/") else "other"
    )
    return (
        EvidenceReading(
            category=category,
            labels=labels,
            extracted_text=text.strip(),
            summary_am="ማስረጃው በምስጢር ተቀምጧል። (ከመስመር ውጭ ስለሆነ ምስሉ አልተነበበም።)",
            summary_en="Evidence stored securely. (Offline mode: image text was not read automatically.)",
            platform="unknown",
            message_dates=[],
            injuries=[],
        ),
        "offline",
    )
