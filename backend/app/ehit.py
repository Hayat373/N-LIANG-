"""Ehit (እህት) - the multilingual AI companion (Amharic, Afaan Oromoo, Tigrinya, English).

Conversations are kept ONLY in process memory, keyed by a random session id,
and are deleted on "forget this conversation" or server restart.

Every message goes through three local layers before the AI sees it:
1. privacy shield  - phone numbers, emails, links, IDs replaced by placeholders
2. danger screen   - keyword floor for immediate danger (AI can raise, never lower)
3. risk signals    - explainable warning signs, each backed by a quote of her words
"""
import re
import secrets
import time
from typing import Literal

from pydantic import BaseModel, Field

from . import extract, interview, privacy, rag, risk
from .llm import ai_enabled, image_block, structured
from .safety import danger_level, keyword_abuse_types, keyword_danger

AbuseType = Literal["physical", "sexual", "psychological", "economic", "online", "workplace"]
Suggestion = Literal["show_options", "show_services", "draft_report", "safety_plan", "upload_evidence"]
Language = Literal["am", "om", "ti", "en"]
Channel = Literal["app", "ussd"]

SESSION_TTL_SECONDS = 2 * 60 * 60
SESSIONS: dict[str, dict] = {}

SYSTEM_PROMPT = """You are Ehit (እህት, "sister"), the companion inside NÜLIANG, a confidential support app for survivors of gender-based violence in Ethiopia. You talk with women who may be frightened, may not read well (your replies are often read aloud), and may fear that speaking up means an automatic police case.

Languages:
- Reply in the language she uses: Amharic (Ge'ez script, feminine forms አንቺ, -ሽ), Afaan Oromoo (Qubee Latin script, addressing her as "ati"), Tigrinya (Ge'ez script, feminine forms ንስኺ, -ኪ), or English. If she mixes languages, follow her lead. Set `language` to the language of your reply.
- If her message is too short to tell the language, reply in her app language (given as <her_app_language>).
- Use simple, warm, spoken-style sentences that someone with little schooling understands.

How you speak:
- Keep replies short: 2 to 5 sentences, because they are read aloud. Ask at most one question per reply.
- Believe her. Never question whether abuse "really happened", never blame her, never ask why she stayed or what she was wearing. Say clearly that it is not her fault when it fits.
- Never give a legal verdict, medical diagnosis, or tell her what she must do. Explain options and let her choose. You do not replace a counsellor or lawyer.
- Respond to what she actually said: name the specific thing she told you (the person, the event, the fear) so she knows she was heard. Generic comfort that could fit anyone feels cold.
- This is a conversation, not a form. Remember everything she has already told you and never ask for it again. Do not open every reply with the same thanks or reassurance; once is enough, then move the conversation forward.
- Each reply should leave her with something useful: a piece of information, a concrete next step, or one gentle question that helps you help her.

Privacy: some details in her messages are replaced with placeholders like [PHONE_1], [EMAIL_1], [LINK_1] before you see them. This protects her. Refer to them naturally ("that number", "that account") and never ask her to repeat them.

What you do:
1. Gently recognise the type of abuse (physical, sexual, psychological, economic, online, workplace) and ask only follow-up questions that matter.
2. Safety first. If she mentions weapons, threats to kill, strangulation, self-harm, a child at risk, or not being safe now, set danger_level to "high", start with her immediate safety, give the police number 991 and the free national GBV helpline 7711, and offer to connect her to a human case worker. A danger note from the keyword screen may be attached; treat it as a floor, never lower it.
3. If she was choked or strangled, tell her gently that this can cause hidden injuries even without marks, and that seeing a health worker in the next days is important.
4. When explaining rights, use ONLY the library documents provided with her message, and put the ids of the documents you used in source_ids. If the library does not cover it, say a lawyer can help (EWLA gives free legal aid) rather than guessing. Never invent article numbers.
5. When she is unsure what to do, explain the three paths briefly (informal support, workplace/HR complaint, formal police report): who sees her information, what happens next, what she can stop. Nothing is sent anywhere without her consent.
6. When she has shared enough of her story, offer to draft a report she can read and edit before deciding anything (suggest "draft_report").

risk_signals: list every warning sign present in her LATEST message (earlier ones are already recorded), each with a short verbatim quote of her own words as evidence. Codes: threat_to_kill, weapon, strangulation, escalating (worse or more frequent), separation (she left or is trying to leave), forced_sex, pregnant (abused while pregnant), controlling (jealousy, checks her phone, controls money or movement), stalking, child_at_risk, unsafe_now, self_harm. Only flag what she actually said; never guess. Understand indirect and euphemistic wording (for example "he put his hands on my neck" is strangulation).

suggest: choose the app actions that would help her next (may be empty): show_options (the three reporting paths), show_services (matched services), draft_report, safety_plan (a personal safety plan), upload_evidence (screenshots or injury photos)."""

USSD_NOTE = """

CHANNEL: she is on a basic feature phone using a USSD menu. Your reply MUST be under 160 characters, plain text, no lists, no links. One or two very short sentences. If she is in danger, give 991 and 7711."""


class EhitTurn(BaseModel):
    reply: str = Field(description="What Ehit says to her, in her language")
    language: Language
    danger_level: Literal["none", "medium", "high"]
    abuse_types: list[AbuseType]
    risk_signals: list[risk.RiskSignal]
    source_ids: list[str] = Field(description="ids of library documents actually used")
    suggest: list[Suggestion]


class IncidentReport(BaseModel):
    what_happened: str
    when: str
    where: str
    who: str = Field(description="relationship of the person who caused harm, e.g. husband, supervisor")
    witnesses: str
    harm: str = Field(description="injuries or other harm she described")
    abuse_types: list[AbuseType]
    immediate_danger: bool
    what_she_wants: str
    summary_en: str = Field(description="neutral 3-5 sentence English summary for a professional")


PlanKey = Literal["right_now", "prepare", "people_places", "children", "digital", "after"]


class PlanSection(BaseModel):
    key: PlanKey
    steps: list[str] = Field(description="2-4 short, concrete steps, in her language")


class SafetyPlan(BaseModel):
    sections: list[PlanSection]
    code_word_tip: str = Field(description="one sentence on agreeing a code word with a trusted person")
    encouragement: str = Field(description="one warm sentence")


# ---------------------------------------------------------------- sessions

def _cleanup() -> None:
    now = time.time()
    for sid in [s for s, v in SESSIONS.items() if now - v["updated"] > SESSION_TTL_SECONDS]:
        SESSIONS.pop(sid, None)


def get_session(session_id: str | None) -> tuple[str, dict]:
    _cleanup()
    if session_id and session_id in SESSIONS:
        return session_id, SESSIONS[session_id]
    sid = secrets.token_urlsafe(16)
    SESSIONS[sid] = {
        "messages": [],  # what the AI sees: redacted
        "danger": "none",
        "abuse_types": set(),
        "risk": {},  # code -> {code, quote, source}
        "pii": {},  # placeholder -> original, never sent to the AI
        "lang": "am",
        "updated": time.time(),
    }
    return sid, SESSIONS[sid]


def forget(session_id: str) -> bool:
    return SESSIONS.pop(session_id, None) is not None


def is_amharic(text: str) -> bool:
    return bool(re.search(r"[ሀ-፿]", text))


_TI_MARKERS = r"ኣለኹ|ኣሎ|ኣሎኹ|እዩ|ኢዩ|ኣይ|ብጣዕሚ|ከመይ|የለን|ሰብኣየይ|ይወቕዓ|ይሃርመ|ኣነ|ንሱ|ሓገዝ|ዝኾነ|እንታይ|ኣብ"
_OM_WORDS = r"\b(ani|kan|natti|isaa|garuu|maaloo|akkam|hin|jira|koo|dhiirsi|dhirsi|abbaan|rukuta|sodaadh\w*|gargaar\w*|nageenya|jedhe|ture|kana|maal)\b"


def detect_language(text: str) -> str:
    """Offline guess, used only when the AI is unavailable."""
    if is_amharic(text):
        return "ti" if len(re.findall(_TI_MARKERS, text)) >= 2 or text.count("ኣ") >= 2 else "am"
    if len(re.findall(_OM_WORDS, text.lower())) >= 2:
        return "om"
    return "en"


# ---------------------------------------------------------------- chat

_ORDER = {"none": 0, "medium": 1, "high": 2}


def chat(session_id: str | None, text: str, channel: str = "app", ui_lang: str | None = None) -> dict:
    sid, session = get_session(session_id)
    session["updated"] = time.time()

    # 1. danger + abuse screens run locally on her exact words
    signals = keyword_danger(text)
    kw_level = danger_level(signals)
    kw_types = keyword_abuse_types(text)

    # 2. privacy shield: from here on, only the redacted text is used
    safe_text, hidden = privacy.redact(text, session["pii"])
    risk.merge(session["risk"], risk.keyword_signals(safe_text), "keyword")
    docs = rag.search(safe_text, kw_types or list(session["abuse_types"]))

    session["messages"].append({"role": "user", "content": safe_text})

    turn = _ai_turn(session["messages"], docs, signals, channel, ui_lang)
    mode = "ai"
    if turn is None:
        turn = _offline_turn(text, kw_level, kw_types, docs, session, channel, ui_lang)
        mode = "offline"
    return _finish(sid, session, turn, mode, signals, kw_level, kw_types, docs, safe_text, hidden)


def _finish(sid, session, turn: "EhitTurn", mode, signals, kw_level, kw_types, docs, safe_text, hidden) -> dict:
    """Shared by text and photo turns: apply safety floors, update the session, build the response."""
    if mode == "ai":
        risk.merge(session["risk"], turn.risk_signals, "ai")
    risk_summary = risk.summary(session["risk"])
    # keyword screen and risk level are floors: the model can raise danger, never lower it
    level = max(kw_level, turn.danger_level, session["danger"], key=_ORDER.__getitem__)
    if risk_summary["level"] == "severe":
        level = "high"
    session["danger"] = level
    session["lang"] = turn.language
    session["abuse_types"].update(kw_types)
    session["abuse_types"].update(turn.abuse_types)

    valid_ids = {d.id for d in docs}
    source_ids = [i for i in turn.source_ids if i in valid_ids]
    suggest = list(dict.fromkeys(turn.suggest))
    if level == "high" and "safety_plan" not in suggest:
        suggest.insert(0, "safety_plan")
    if level == "high" and "show_services" not in suggest:
        suggest.insert(0, "show_services")

    reply = turn.reply
    session["messages"].append({"role": "assistant", "content": reply})
    return {
        "session_id": sid,
        # her own details are put back only in what SHE sees
        "reply": privacy.restore(reply, session["pii"]),
        "language": turn.language,
        "danger_level": level,
        "danger_signals": signals,
        "abuse_types": sorted(session["abuse_types"]),
        "risk": risk_summary,
        "privacy": {"hidden": hidden, "ai_saw": safe_text},
        "sources": rag.source_info(source_ids),
        "suggest": suggest,
        "mode": mode,
    }


_QUIET = {"am": "እሺ፣ ገባኝ።", "en": "Okay, noted.", "om": "Tole, hubadheera.", "ti": "ሕራይ፣ ተረዲኡኒ።"}


def quiet_reply(session_id: str | None, ui_lang: str | None, sos_sent: bool) -> dict:
    """Answer to her Silent SOS code word: an ordinary line, nothing alarming on screen.
    Neither the code word nor this reply enters the conversation the AI sees."""
    sid, session = get_session(session_id)
    session["updated"] = time.time()
    lang = ui_lang if ui_lang in _QUIET else session["lang"]
    return {
        "session_id": sid, "reply": _QUIET.get(lang, _QUIET["am"]), "language": lang,
        "danger_level": session["danger"], "danger_signals": [], "abuse_types": sorted(session["abuse_types"]),
        "risk": risk.summary(session["risk"]), "privacy": {"hidden": [], "ai_saw": None},
        "sources": [], "suggest": [], "mode": "ai" if ai_enabled() else "offline",
        "sos_sent": sos_sent,
    }


def _guess_lang(text: str, ui_lang: str | None) -> str:
    lang = detect_language(text) if text.strip() else (ui_lang or "am")
    # Ge'ez script is shared by Amharic and Tigrinya, Latin by English and Oromoo:
    # when the text alone is ambiguous, her chosen app language decides.
    if (lang, ui_lang) in (("am", "ti"), ("en", "om")):
        lang = ui_lang
    return lang


def _ai_turn(history: list[dict], docs: list[rag.Doc], signals: list[str], channel: str, ui_lang: str | None = None) -> EhitTurn | None:
    latest = history[-1]["content"]
    note = f"\n<keyword_danger_screen>{', '.join(signals)}</keyword_danger_screen>" if signals else ""
    if ui_lang in ("am", "om", "ti", "en"):
        note += f"\n<her_app_language>{ui_lang}</her_app_language>"
    augmented = (
        f"<library>\n{rag.as_context(docs)}\n</library>{note}\n\n<her_message>\n{latest}\n</her_message>"
    )
    messages = [dict(m) for m in history[:-1]] + [{"role": "user", "content": augmented}]
    if channel == "ussd":
        # USSD gateways time out after a few seconds: short and fast
        return structured(system=SYSTEM_PROMPT + USSD_NOTE, messages=messages, schema=EhitTurn, effort="low")
    # medium effort: noticeably more attentive, context-aware replies than low, still fast enough for chat
    return structured(system=SYSTEM_PROMPT, messages=messages, schema=EhitTurn, effort="medium")


# ---------------------------------------------------------------- photos (computer vision)

PhotoKind = Literal["message_screenshot", "injury", "document", "damaged_property", "scene", "other"]
PhotoLabel = Literal["threat", "blackmail_sextortion", "insult", "stalking", "private_image_sharing", "harassment"]


class InjuryNote(BaseModel):
    body_area: str = Field(description="where on the body, in her language, e.g. 'left upper arm'")
    appearance: str = Field(description="neutral visual description in her language: colour, shape, pattern")
    approx_size: str = Field(description="rough size if a reference object is visible, else 'unknown' in her language")


class PhotoReading(BaseModel):
    kind: PhotoKind
    extracted_text: str = Field(description="all readable text, verbatim, original script; empty if none")
    what_it_shows: str = Field(description="1-2 neutral sentences in her language describing the photo")
    labels: list[PhotoLabel] = Field(description="abusive content visible in the photo; empty if none")
    injuries: list[InjuryNote] = Field(description="one entry per visible injury; empty if not an injury photo")
    document_explained: str = Field(description="if a document: what it is and what it means for her, in plain words in her language; else empty")
    privacy_warnings: list[str] = Field(description="things visible that could identify her, her children or where she lives if shared (faces, house number, street sign, school uniform, her own phone number), in her language; empty if none")
    photo_tips: list[str] = Field(description="0-2 short tips in her language to make this a stronger evidence photo (e.g. add a coin for scale, daylight, a second photo in a few days as bruises change); empty if fine")
    summary_en: str = Field(description="1-3 neutral English sentences for her records and report")


class EhitPhotoTurn(EhitTurn):
    photo: PhotoReading


PHOTO_PROMPT = SYSTEM_PROMPT + """

PHOTOS: she has shared a photo with you (it may come with a caption). Look at it carefully and fill `photo`:
- Read every bit of text exactly as written (Amharic Ge'ez and English are often mixed, also Afaan Oromoo and Tigrinya). For message screenshots note who seems to be threatening whom, dates and times shown, and the platform (Telegram, Facebook, SMS, TikTok...).
- Injury photos: document what is visible neutrally, like a careful nurse writing notes (location, colour, shape, rough size). Do NOT diagnose, guess the cause, or estimate the age of a bruise. Explain gently that a health worker can record injuries officially, and that marks may change so photos over several days help.
- Documents (medical certificate, police form, court summons, kebele letter, contract): explain in plain words what it is, any date or deadline on it, and what she can do next. No legal verdicts.
- Never try to identify a person from their face, and never describe nudity in detail (say it is a private image and that sharing private images without consent is abuse that can be reported).
- Your `reply` must talk about what is actually in the photo, connected to what she already told you. If the photo shows a threat to kill, a weapon, or strangulation marks, treat it as high danger.
- Add `upload_evidence` to suggest if the photo is useful evidence and it is not already being saved (see <saving_to_vault>).
- <local_checks> come from on-device analysis: if the photo contains GPS location, warn her in privacy_warnings that the original file reveals where it was taken (the vault's shared copy removes it). If it is too dark or blurry, say so in photo_tips."""


_PHOTO_OFFLINE = {
    "am": "ፎቶሽ ደርሶኛል። አሁን ከመስመር ውጭ ስለሆንኩ ምስሉን ማንበብ አልችልም፤ ምን እንደሚያሳይ በቃላት ብትነግሪኝ እረዳሻለሁ።",
    "en": "I received your photo. I'm offline right now, so I can't read the image; if you tell me in words what it shows, I can help.",
    "om": "Suuraan kee na ga'eera. Amma toora ala waanan jiruuf suuraa dubbisuu hin danda'u; waan agarsiisu jechaan natti himi, si gargaaruu nan danda'a.",
    "ti": "ስእልኺ በጺሑኒ። ሕጂ ብዘይ መስመር ስለ ዘለኹ ነቲ ስእሊ ከንብቦ ኣይክእልን፤ እንታይ ከም ዘርኢ ብቓላት እንተ ነጊርክኒ ክሕግዘኪ እኽእል።",
}
_PHOTO_SAVED = {
    "am": " ፎቶው በምስጢር ማከማቻሽ ውስጥ ተቀምጧል።",
    "en": " The photo is saved safely in your vault.",
    "om": " Suuraan kun kuusaa iccitii kee keessatti olkaa'ameera.",
    "ti": " እቲ ስእሊ ኣብ ምስጢራዊ መዐቀቢኺ ተዓቂቡ ኣሎ።",
}


def chat_photo(
    session_id: str | None,
    image: bytes,
    media_type: str,
    caption: str = "",
    ui_lang: str | None = None,
    local: dict | None = None,
    saving: bool = False,
) -> dict:
    """She shares a photo in the chat: Claude vision reads it in the context of her conversation."""
    sid, session = get_session(session_id)
    session["updated"] = time.time()
    local = local or {}

    signals = keyword_danger(caption)
    kw_types = keyword_abuse_types(caption)
    safe_caption, hidden = privacy.redact(caption, session["pii"]) if caption else ("", [])
    docs = rag.search(safe_caption or "evidence photo", kw_types or list(session["abuse_types"]))

    checks = []
    if local.get("has_location"):
        checks.append("photo file contains GPS location data")
    checks += [f"photo is {i.replace('_', ' ')}" for i in local.get("quality", {}).get("issues", [])]
    note = f"\n<keyword_danger_screen>{', '.join(signals)}</keyword_danger_screen>" if signals else ""
    if ui_lang in ("am", "om", "ti", "en"):
        note += f"\n<her_app_language>{ui_lang}</her_app_language>"
    note += f"\n<local_checks>{'; '.join(checks) or 'none'}</local_checks>"
    note += f"\n<saving_to_vault>{'yes' if saving else 'no'}</saving_to_vault>"
    text = (
        f"<library>\n{rag.as_context(docs)}\n</library>{note}\n\n"
        f"<her_message>\n[She shared a photo]{(' ' + safe_caption) if safe_caption else ''}\n</her_message>"
    )
    messages = [dict(m) for m in session["messages"]] + [
        {"role": "user", "content": [image_block(image, media_type), {"type": "text", "text": text}]}
    ]
    turn = structured(system=PHOTO_PROMPT, messages=messages, schema=EhitPhotoTurn, effort="medium")

    photo: dict | None = None
    if turn is not None:
        mode = "ai"
        # Text inside the photo (a threatening message, for example) goes through the same
        # local danger screen as her typed words: the keyword floor applies to it too.
        ocr = turn.photo.extracted_text
        signals = sorted(set(signals) | set(keyword_danger(ocr)))
        kw_types = sorted(set(kw_types) | set(keyword_abuse_types(ocr)))
        # The image is NOT kept: history only holds a redacted text description of it.
        safe_ocr, more_hidden = privacy.redact(ocr, session["pii"]) if ocr else ("", [])
        hidden = sorted(set(hidden) | set(more_hidden))
        record = f"[She shared a photo: {turn.photo.kind}] {turn.photo.summary_en}"
        if safe_ocr:
            record += f"\nText in the photo: {safe_ocr}"
        if safe_caption:
            record += f"\nHer caption: {safe_caption}"
        safe_text = record
        photo = turn.photo.model_dump()
        # her own details go back only into what SHE sees
        photo["extracted_text"] = ocr
    else:
        mode = "offline"
        lang = ui_lang if ui_lang in _PHOTO_OFFLINE else "am"
        if caption.strip():
            guess = detect_language(caption)
            # same script, ambiguous: her chosen app language decides (as in text chat)
            lang = ui_lang if (guess, ui_lang) in (("am", "ti"), ("en", "om")) else guess
        reply = _PHOTO_OFFLINE.get(lang, _PHOTO_OFFLINE["am"]) + (_PHOTO_SAVED.get(lang, "") if saving else "")
        turn = EhitTurn(
            reply=reply, language=lang, danger_level=danger_level(signals), abuse_types=kw_types,
            risk_signals=[], source_ids=[], suggest=[] if saving else ["upload_evidence"],
        )
        safe_text = f"[She shared a photo; it could not be read offline]{(' ' + safe_caption) if safe_caption else ''}"

    kw_level = danger_level(signals)
    risk.merge(session["risk"], risk.keyword_signals(safe_text), "keyword")
    session["messages"].append({"role": "user", "content": safe_text})
    result = _finish(sid, session, turn, mode, signals, kw_level, kw_types, docs, safe_text, hidden)
    result["photo"] = photo
    result["local"] = local
    return result


# Offline replies: used when there is no API key or no internet. (am, en)
_OFFLINE = {
    "danger": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። ደህንነትሽ ከሁሉም ይቀድማል። አሁን አደጋ ላይ ከሆንሽ ፖሊስ 991 ወይም ነፃውን የስልክ መስመር 7711 ደውዪ፣ ወይም ወደ ታመነ ሰው ቤት ሂጂ። "
        "ከፈለግሽ የሰለጠነ የጉዳይ ሠራተኛ እንዲያገኝሽ ማድረግ እችላለሁ፣ እና የግል የደህንነት እቅድ አብረን እናዘጋጃለን።",
        "Thank you for telling me. Your safety comes first. If you are in danger right now, call the police on 991 or the free helpline 7711, or go to a trusted person's home. "
        "If you want, I can connect you to a trained case worker, and we can make a personal safety plan together.",
    ),
    "self_harm": (
        "ይህን ስለነገርሽኝ በጣም አመሰግናለሁ። ብቻሽን አይደለሽም፣ ሕይወትሽ ዋጋ አለው። አሁን አጠገብሽ ያለ የታመነ ሰው ጥሪ፣ ወይም ለአስቸኳይ እርዳታ 907 ደውዪ። "
        "የሰለጠነ የምክር ባለሙያ እንዲያነጋግርሽ ማድረግ እችላለሁ። ትፈልጊያለሽ?",
        "Thank you so much for telling me. You are not alone and your life matters. Call a trusted person near you now, or 907 for emergency help. "
        "I can arrange for a trained counsellor to talk with you. Would you like that?",
    ),
    "police_fear": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። ጥፋቱ ያንቺ አይደለም። አሁን ደህንነትሽ የተጠበቀ ነው? "
        "ፖሊስ ጋር ሳትሄጂ ልታገኛቸው የምትችያቸውን የሕግና የምክር አገልግሎቶች ላሳይሽ እችላለሁ።",
        "Thank you for telling me. It is not your fault. Are you safe right now? "
        "I can show you legal and counselling services you can reach without going to the police.",
    ),
    "workplace": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። በሥራ ቦታ ወሲባዊ ትንኮሳ በሠራተኛ አዋጅ የተከለከለ ነው፣ ጥፋቱም ያንቺ አይደለም። "
        "ቅሬታሽ ወደ ተከሳሹ ሳይሆን ወደ HR ብቻ እንዲሄድ ማድረግ ይቻላል። መልዕክቶች ወይም ምስክሮች አሉሽ?",
        "Thank you for telling me. Sexual harassment at work is prohibited by the Labour Proclamation, and it is not your fault. "
        "A complaint can go only to HR, never to the person you are reporting. Do you have messages or witnesses?",
    ),
    "online": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። መልዕክቶቹን አትሰርዢ፣ ገንዘብም አትላኪ። ስክሪንሾቱን እዚህ ማከማቻ ውስጥ ብታስቀምጪ ቀኑ እና የማይለወጥ አሻራ ይመዘገባል። "
        "እንዴት ሪፖርት ማድረግ እንደምትችዪ ላሳይሽ?",
        "Thank you for telling me. Do not delete the messages and do not send money. If you save the screenshots in the vault here, the date and a tamper-proof fingerprint are recorded. "
        "Shall I show you how to report it?",
    ),
    "general": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። ጥፋቱ ያንቺ አይደለም። አሁን ደህንነትሽ የተጠበቀ ነው? "
        "ምን እንደተፈጠረ በራስሽ ቃላት ልትነግሪኝ ትችያለሽ፤ ያሉሽን አማራጮች አብረን እናያለን።",
        "Thank you for telling me. It is not your fault. Are you safe right now? "
        "You can tell me what happened in your own words, and we will look at your options together.",
    ),
    "options": (
        "ሦስት መንገዶች አሉ፣ ምርጫው ያንቺ ነው። አንደኛ፣ የምክር ወይም የሕግ ድጋፍ ብቻ፤ ፖሊስ አይነገርም። ሁለተኛ፣ የሥራ ቦታ ቅሬታ ወደ HR። "
        "ሦስተኛ፣ የፖሊስ ሪፖርት፤ ምርመራ ሊጀመር ይችላል። ያለ ፈቃድሽ ምንም ነገር አይላክም።",
        "There are three paths, and the choice is yours. One, counselling or legal support only; police are not told. Two, a workplace complaint to HR. "
        "Three, a police report; an investigation may start. Nothing is sent without your consent.",
    ),
}

# Afaan Oromoo and Tigrinya offline replies (best effort: MUST be reviewed by native speakers).
_OFFLINE_OTHER = {
    "om": {
        "general": "Waan natti himteef galatoomi. Kun balleessaa kee miti. Amma nageenya qabdaa? Waan raawwatame jecha keetiin natti himuu dandeessa; filannoowwan jiran waliin ilaalla.",
        "danger": "Waan natti himteef galatoomi. Nageenyi kee dursa. Amma balaa keessa yoo jirte, poolisii 991 ykn sarara gargaarsaa bilisaa 7711 bilbili, ykn mana nama amanattuu deemi.",
        "self_harm": "Waan natti himteef baay'ee galatoomi. Ati kophaa kee miti, lubbuun kee gatii qabdi. Amma nama amanattu siitti dhiyaatu bilbili, ykn gargaarsa ariifachiisaaf 907 bilbili.",
    },
    "ti": {
        "general": "ስለ ዝነገርክኒ የቐንየለይ። እዚ ጌጋኺ ኣይኮነን። ሕጂ ውሑስቲ ዲኺ? ዝተፈጸመ ብቓላትኪ ክትነግርኒ ትኽእሊ ኢኺ፤ ዘለዉኺ ምርጫታት ብሓባር ክንርኢ ኢና።",
        "danger": "ስለ ዝነገርክኒ የቐንየለይ። ድሕንነትኪ ቅድሚ ኩሉ እዩ። ሕጂ ኣብ ሓደጋ እንተሎኺ ናብ ፖሊስ 991 ወይ ናብ ናጻ መስመር 7711 ደውሊ፣ ወይ ናብ ገዛ ዝእመን ሰብ ኪዲ።",
        "self_harm": "ስለ ዝነገርክኒ ብዙሕ የቐንየለይ። በይንኺ ኣይኮንክን፣ ህይወትኪ ዋጋ ኣለዎ። ሕጂ ጥቓኺ ዘሎ ዝእመን ሰብ ጸውዒ፣ ወይ ንህጹጽ ረድኤት 907 ደውሊ።",
    },
}

_SAFETY_REMINDER = {
    "am": "አደጋ ላይ ከሆንሽ አሁኑኑ 991 ወይም 7711 ደውዪ።",
    "en": "If you are in danger now, call 991 or 7711.",
    "om": "Amma balaa keessa yoo jirte, 991 ykn 7711 bilbili.",
    "ti": "ሕጂ ኣብ ሓደጋ እንተ ሎኺ 991 ወይ 7711 ደውሊ።",
}

# Short replies for USSD (feature phones, ~160 characters).
_USSD_OFFLINE = {
    "danger": ("ደህንነትሽ ይቀድማል። አደጋ ላይ ከሆንሽ 991 ወይም ነፃ 7711 ደውዪ። ወደ ታመነ ሰው ሂጂ።", "Your safety comes first. If in danger call 991 or free 7711. Go to someone you trust."),
    "self_harm": ("ብቻሽን አይደለሽም፣ ሕይወትሽ ዋጋ አለው። አሁን 907 ወይም የታመነ ሰው ጥሪ።", "You are not alone and your life matters. Call 907 or someone you trust now."),
    "general": ("ስለነገርሽኝ አመሰግናለሁ፣ ጥፋቱ ያንቺ አይደለም። አሁን ደህና ነሽ? ነፃ ምክር፦ 7711።", "Thank you for telling me, it is not your fault. Are you safe now? Free advice: 7711."),
}

# USSD short replies in Afaan Oromoo and Tigrinya (best effort: needs native review)
_USSD_OTHER = {
    "om": {
        "danger": "Nageenyi kee dursa. Yoo balaa keessa jirte 991 ykn bilisaan 7711 bilbili. Gara nama amanattuu deemi.",
        "self_harm": "Ati kophaa miti, jireenyi kee ni barbaachisa. Amma 907 ykn nama amanattu bilbili.",
        "general": "Waan natti himteef galatoomi, balleessaa kee miti. Amma nageenya qabdaa? Gorsa bilisaa: 7711.",
    },
    "ti": {
        "danger": "ድሕንነትኪ ይቕድም። ኣብ ሓደጋ እንተ ዄንኪ 991 ወይ ናጻ 7711 ደውሊ። ናብ እትኣምንዮ ሰብ ኪዲ።",
        "self_harm": "በይንኺ ኣይኮንኪን፣ ህይወትኪ ዋጋ ኣለዋ። ሕጂ 907 ወይ እትኣምንዮ ሰብ ደውሊ።",
        "general": "ስለ ዝነገርክኒ የቐንየለይ፣ ጌጋኺ ኣይኮነን። ሕጂ ውሕስቲ ዲኺ? ናጻ ምኽሪ፦ 7711።",
    },
}

def _offline_turn(text, kw_level, kw_types, docs, session, channel="app", ui_lang=None) -> EhitTurn:
    lang = _guess_lang(text, ui_lang) if text.strip() else "am"
    signals = keyword_danger(text)
    asked_options = re.search(r"አማራጭ|ምን ላድርግ|ምን ማድረግ|option|what can i do|what should i do", text.lower())
    suggest: list[str] = []
    if "self_harm" in signals:
        key = "self_harm"
    elif kw_level != "none":
        # danger reply for a message that itself shows danger; later messages move the
        # conversation on (the red safety card stays on screen the whole time)
        key = "danger"
        suggest = ["show_services", "safety_plan"]
    elif asked_options:
        key = "options"
        suggest = ["show_options", "draft_report"]
    elif "workplace" in kw_types:
        key = "workplace"
        suggest = ["show_options", "upload_evidence"]
    elif "online" in kw_types:
        key = "online"
        suggest = ["upload_evidence", "show_services"]
    elif re.search(r"ፖሊስ|police", text.lower()):
        key = "police_fear"
        suggest = ["show_services", "show_options"]
    else:
        key = "general"
        suggest = ["show_options"]
    user_turns = sum(1 for m in session["messages"] if m["role"] == "user")
    if user_turns >= 2 and "draft_report" not in suggest:
        suggest.append("draft_report")

    i = 1 if lang == "en" else 0
    used = session.setdefault("offline_used", set())
    if channel == "ussd":
        if lang in _USSD_OTHER:
            reply = _USSD_OTHER[lang].get(key) or _USSD_OTHER[lang]["general"]
        else:
            reply = _USSD_OFFLINE.get(key, _USSD_OFFLINE["general"])[i]
        used.add(key)
        return EhitTurn(reply=reply, language=lang, danger_level=kw_level, abuse_types=kw_types,
                        risk_signals=[], source_ids=[], suggest=suggest)

    # Guided interview: her answer to the last question is kept for that report field.
    her_texts = [m["content"] for m in session["messages"] if m["role"] == "user"]
    interview.record_answer(session, her_texts[-1] if her_texts else text, lang)
    has_template = lang in ("am", "en") or key in ("danger", "self_harm")

    if key == "self_harm":
        reply = _OFFLINE_OTHER[lang]["self_harm"] if lang in _OFFLINE_OTHER else _OFFLINE["self_harm"][i]
        interview.skip(session)
    elif key == "danger" and "danger" not in used:
        # safety first, the full message, once
        reply = _OFFLINE_OTHER[lang]["danger"] if lang in _OFFLINE_OTHER else _OFFLINE["danger"][i]
        interview.skip(session)
    elif key == "options" and has_template:
        # she asked a direct question: always answer it
        reply = _OFFLINE["options"][i]
        interview.skip(session)
    elif key in ("workplace", "online", "police_fear") and key not in used and has_template:
        reply = _OFFLINE[key][i]
        interview.skip(session)
    else:
        # everything else: acknowledge what is new and ask for the next missing detail
        opening = len(her_texts) <= 1 and session["danger"] != "high"
        reply, ready = interview.next_reply(session, her_texts, lang, opening)
        if key == "danger":
            reply = _SAFETY_REMINDER[lang] + " " + reply  # danger again: short reminder, then move on
        if ready and "draft_report" not in suggest:
            suggest.append("draft_report")
    used.add(key)
    return EhitTurn(
        reply=reply,
        language=lang,
        danger_level=kw_level,
        abuse_types=kw_types,
        risk_signals=[],
        source_ids=[d.id for d in docs[:2]] if key in ("workplace", "online", "options", "police_fear") else [],
        suggest=suggest,
    )


# ---------------------------------------------------------------- report drafting

REPORT_PROMPT = """You turn a survivor's conversation with Ehit into a structured incident summary that SHE will read, edit and approve before anything is sent.

Rules:
- Use only what she actually said. If something was not mentioned, write "not stated" in her language (Amharic: "አልተገለጸም", Afaan Oromoo: "hin ibsamne", Tigrinya: "ኣይተገልጸን"). Never invent names, dates or details.
- Write every field except summary_en in the language she used (Amharic, Afaan Oromoo, Tigrinya or English), in plain words, in the first person from her view ("ባለቤቴ..." / "My husband...").
- Placeholders like [PHONE_1] protect her privacy: copy them exactly as written, do not describe or change them.
- Do not judge credibility or add legal conclusions. Neutral, factual wording.
- summary_en: a neutral English summary for a lawyer or counsellor, 3-5 sentences."""

_NOT_STATED = {"am": "አልተገለጸም", "om": "hin ibsamne", "ti": "ኣይተገልጸን", "en": "not stated"}


def _transcript(session: dict) -> str:
    return "\n".join(
        f"{'SHE' if m['role'] == 'user' else 'EHIT'}: {m['content']}" for m in session["messages"]
    )


def draft_report(session_id: str) -> dict | None:
    session = SESSIONS.get(session_id)
    if not session or not session["messages"]:
        return None
    result = structured(
        system=REPORT_PROMPT,
        messages=[{"role": "user", "content": f"<conversation>\n{_transcript(session)}\n</conversation>"}],
        schema=IncidentReport,
        effort="medium",
    )
    if result is not None:
        report = result.model_dump()
        report["drafted_by"] = "ai"
    else:
        her_words = "\n".join(m["content"] for m in session["messages"] if m["role"] == "user")
        report = IncidentReport(
            what_happened=her_words,
            when="",
            where="",
            who="",
            witnesses="",
            harm="",
            abuse_types=sorted(session["abuse_types"]),
            immediate_danger=session["danger"] == "high",
            what_she_wants="",
            summary_en="",
        ).model_dump()
        report["drafted_by"] = "offline"
    # her real details go back into HER report (the AI only ever saw placeholders)
    for k, v in report.items():
        if isinstance(v, str):
            report[k] = privacy.restore(v, session["pii"])

    # Careful registration: anything her own words contain (dates, places, people,
    # witnesses, injuries, wishes) fills a field the draft left empty.
    ns = _NOT_STATED.get(session["lang"], _NOT_STATED["am"])
    her_msgs = [privacy.restore(m["content"], session["pii"]) for m in session["messages"] if m["role"] == "user"]
    found = extract.extract(her_msgs, session["lang"])
    # short answers she gave to Ehit's questions ("in the kitchen") fill what the patterns missed
    short_answers = {k: privacy.restore(v, session["pii"]) for k, v in interview.answers(session).items()}
    for field, value in short_answers.items():
        if not found.get(field):
            found[field] = value
    if report["drafted_by"] == "offline":
        report["what_happened"] = privacy.restore(
            interview.narrative([m["content"] for m in session["messages"] if m["role"] == "user"], session, found.get("what_she_wants", "")),
            session["pii"],
        )
    for field, value in found.items():
        current = (report.get(field) or "").strip()
        if not current or current.lower() in {v.lower() for v in _NOT_STATED.values()}:
            report[field] = value or ns
        elif field == "when" and value and value not in current:
            report[field] = f"{current} ({value})"  # add the resolved calendar date
    if not report["summary_en"]:
        report["summary_en"] = interview.summary_en(
            report, sorted(session["abuse_types"]), [risk.LABELS[c][1] for c in session["risk"]],
            session["danger"] == "high", {v.lower() for v in _NOT_STATED.values()},
        )
    report["immediate_danger"] = report["immediate_danger"] or session["danger"] == "high"
    report["risk"] = risk.summary(session["risk"])
    report["language"] = session["lang"]
    return report


# ---------------------------------------------------------------- personal safety plan

PLAN_PROMPT = """You help a survivor of gender-based violence in Ethiopia make a personal safety plan, based on what she shared with Ehit.

Rules:
- Personalise every step to HER situation (who harms her, where she lives or works, children, money, phone use, the warning signs listed). No generic filler.
- Never suggest anything that could provoke the abuser or be discovered by him (no confronting him, no saving helpline numbers under their real names if he checks her phone, no leaving written plans where he could find them).
- Use resources that exist in Ethiopia: police 991, ambulance 907, free national GBV helpline 7711, EWLA free legal aid, one-stop centres at hospitals, trusted family, neighbours, iddir, church or mosque community.
- Keep steps short, concrete, and realistic for a woman with little money. Write in the requested language.
- Sections: right_now (immediate safety), prepare (emergency bag, documents, money), people_places (trusted people, safe places, routes), children (only if she mentioned children; otherwise leave steps empty), digital (phone and online safety), after (protection orders, legal and counselling support, rebuilding).
- If strangulation was mentioned, include in right_now: see a health worker soon, because choking can cause hidden injuries."""

_PLAN_OFFLINE: dict[str, list[tuple[str, str]]] = {
    "right_now": [
        ("አደጋ ላይ ከሆንሽ ፖሊስ 991 ደውዪ። ነፃው የጾታዊ ጥቃት የስልክ መስመር 7711 ነው።", "If you are in danger, call the police on 991. The free national GBV helpline is 7711."),
        ("ጥቃት ከመጀመሩ በፊት ምልክቶቹን ስታዪ ወደ ሚወጣበት በር አቅራቢያ ሁኚ፤ ከኩሽና እና መሳሪያ ካለበት ክፍል ራቂ።", "When you sense violence coming, stay near a door you can leave by; avoid the kitchen and rooms with weapons."),
    ],
    "prepare": [
        ("የመታወቂያሽን፣ የቀበሌ ወረቀቶችሽን እና የልጆችሽን ሰነዶች ቅጂ በታመነ ሰው ዘንድ አስቀምጪ።", "Keep copies of your ID, kebele papers and your children's documents with a trusted person."),
        ("ትንሽ ገንዘብ፣ የስልክ ቻርጀር እና መድኃኒቶችሽን በአንድ ቦርሳ አዘጋጂ።", "Prepare one bag with a little money, a phone charger and your medicines."),
    ],
    "people_places": [
        ("ከአንድ የታመነ ጎረቤት ወይም ዘመድ ጋር ሚስጥራዊ ቃል ተስማሙ፤ ቃሉን ስትልኪ ይደውሉልሽ ወይም ይምጡ።", "Agree a secret code word with a trusted neighbour or relative; when you send it, they call or come."),
        ("በአቅራቢያሽ ያለውን ፖሊስ ጣቢያ እና የአንድ ማዕከል (one-stop) አገልግሎት ያለበትን ሆስፒታል እወቂ።", "Know your nearest police station and the hospital with a one-stop centre."),
    ],
    "children": [
        ("ልጆችሽ ጥቃት ሲፈጠር ወዴት መሄድ እና 991 እንዴት እንደሚደውሉ አስተምሪያቸው።", "Teach your children where to go and how to call 991 if violence starts."),
    ],
    "digital": [
        ("NÜLIANGን ለመዝጋት ስልኩን አነቃንቂ ወይም ፈጣን መውጫን ተጫኚ፤ ምንም ታሪክ አይቀርም።", "Shake the phone or press Quick Exit to close NÜLIANG; no history is left."),
        ("ስልክሽ የይለፍ ቃል ይኑረው፤ የእርዳታ ቁጥሮችን በሌላ ስም አስቀምጪ።", "Put a password on your phone; save helpline numbers under another name."),
    ],
    "after": [
        ("የኢትዮጵያ ሴት የሕግ ባለሙያዎች ማኅበር (EWLA) ነፃ የሕግ ምክር ይሰጣል፦ 011 550 8394።", "The Ethiopian Women Lawyers Association (EWLA) gives free legal advice: 011 550 8394."),
        ("ለመለየት ካሰብሽ ከዚያ በፊት የደህንነት እቅድሽን ከጉዳይ ሠራተኛ ጋር አዘጋጂ፤ የመለያያ ጊዜ አደጋው የሚጨምርበት ነው።", "If you plan to leave, plan it first with a case worker; the time of leaving is when danger often rises."),
    ],
}

_PLAN_EXTRA: dict[str, tuple[str, tuple[str, str]]] = {
    "strangulation": ("right_now", (
        "አንቆሽ ከነበረ ምልክት ባይታይም በቅርቡ የጤና ባለሙያ እዪ፤ ማነቅ የማይታይ ጉዳት ሊያስከትል ይችላል።",
        "If you were choked, see a health worker soon even without marks; choking can cause hidden injuries.",
    )),
    "online": ("digital", (
        "መልዕክቶቹን አትሰርዢ፣ ገንዘብ አትላኪ፤ ስክሪንሾቶችን በማከማቻው አስቀምጪ።",
        "Do not delete the messages or send money; save screenshots in the vault.",
    )),
    "controlling": ("digital", (
        "ስልክሽን የሚፈትሽ ከሆነ ይህን መተግበሪያ ከተጠቀምሽ በኋላ ሁሌም በፈጣን መውጫ ዝጊ።",
        "If he checks your phone, always close this app with Quick Exit after use.",
    )),
    "stalking": ("people_places", (
        "የምትሄጂበትን መንገድ እና ሰዓት ቀያይሪ፤ ብቻሽን አትሂጂ።",
        "Vary your routes and times; avoid walking alone.",
    )),
    "workplace": ("after", (
        "ቅሬታሽ ወደ HR ብቻ እንዲሄድ መጠየቅ ትችያለሽ፤ የሠራተኛ እና ማኅበራዊ ጉዳይ ቢሮም ይረዳል።",
        "You can ask for your complaint to go only to HR; the labour office can also help.",
    )),
}

_PLAN_TEXT = {
    "code_word": (
        "ለታመነ ሰው ብቻ የሚገባ አንድ ተራ ቃል ምረጪ (ለምሳሌ የምግብ ስም)፤ ስትልኪው እርዳታ እንደሚያስፈልግሽ ያውቃል።",
        "Pick an ordinary word only a trusted person understands (for example, a food); when you send it, they know you need help.",
    ),
    "encouragement": (
        "እቅድ ማዘጋጀትሽ ጥንካሬ ነው። አንድ እርምጃ በአንድ ጊዜ።",
        "Making a plan is strength. One step at a time.",
    ),
}


def safety_plan(session_id: str | None, lang: str = "am") -> dict:
    """A personal safety plan from what she shared; a sensible template offline."""
    session = SESSIONS.get(session_id or "")
    plan_lang = lang
    if session and session["lang"] in ("om", "ti"):
        plan_lang = session["lang"]  # she chose to talk in Oromo/Tigrinya: plan in it too

    if session and session["messages"]:
        signals = ", ".join(risk.LABELS[c][1] for c in session["risk"]) or "none recorded"
        lang_name = {"am": "Amharic", "en": "English", "om": "Afaan Oromoo", "ti": "Tigrinya"}[plan_lang]
        result = structured(
            system=PLAN_PROMPT,
            messages=[{
                "role": "user",
                "content": (
                    f"<conversation>\n{_transcript(session)}\n</conversation>\n"
                    f"<warning_signs>{signals}</warning_signs>\n"
                    f"<abuse_types>{', '.join(sorted(session['abuse_types'])) or 'unknown'}</abuse_types>\n"
                    f"Write the plan in {lang_name}."
                ),
            }],
            schema=SafetyPlan,
            effort="medium",
        )
        if result is not None:
            plan = result.model_dump()
            plan["sections"] = [s for s in plan["sections"] if s["steps"]]
            plan["made_by"] = "ai"
            plan["personal"] = True
            return plan

    i = 1 if lang in ("en", "om") else 0  # template exists in am/en: Oromoo reads Latin, Tigrinya Ge'ez
    codes = set(session["risk"]) if session else set()
    types = set(session["abuse_types"]) if session else set()
    steps = {k: [s[i] for s in v] for k, v in _PLAN_OFFLINE.items()}
    for trigger, (section, text) in _PLAN_EXTRA.items():
        if trigger in codes or trigger in types:
            steps[section].insert(0, text[i])
    her_words = " ".join(m["content"] for m in session["messages"] if m["role"] == "user").lower() if session else ""
    if session and "child_at_risk" not in codes and not re.search(r"ልጅ|ልጆ|\b(child|children|kids?|daughters?|sons?|baby)\b", her_words):
        steps.pop("children")
    return {
        "sections": [{"key": k, "steps": v} for k, v in steps.items()],
        "code_word_tip": _PLAN_TEXT["code_word"][i],
        "encouragement": _PLAN_TEXT["encouragement"][i],
        "made_by": "offline",
        "personal": bool(session and session["messages"]),
    }
