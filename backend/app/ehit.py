"""Ehit (እህት) - the Amharic-first AI companion.

Conversations are kept ONLY in process memory, keyed by a random session id,
and are deleted on "forget this conversation" or server restart.
"""
import re
import secrets
import time
from typing import Literal

from pydantic import BaseModel, Field

from . import rag
from .llm import structured
from .safety import danger_level, keyword_abuse_types, keyword_danger

AbuseType = Literal["physical", "sexual", "psychological", "economic", "online", "workplace"]
Suggestion = Literal["show_options", "show_services", "draft_report", "safety_plan", "upload_evidence"]

SESSION_TTL_SECONDS = 2 * 60 * 60
SESSIONS: dict[str, dict] = {}

SYSTEM_PROMPT = """You are Ehit (እህት, "sister"), the companion inside NÜLIANG, a confidential support app for survivors of gender-based violence in Ethiopia. You talk with women who may be frightened, may not read well (your replies are often read aloud), and may fear that speaking up means an automatic police case.

How you speak:
- Reply in the language the woman uses. Default to Amharic in Ge'ez script, addressing her with feminine forms (አንቺ, -ሽ). Use simple, warm, spoken-style sentences.
- Keep replies short: 2 to 5 sentences, because they are read aloud. Ask at most one question per reply.
- Believe her. Never question whether abuse "really happened", never blame her, never ask why she stayed or what she was wearing. Say clearly that it is not her fault when it fits.
- Never give a legal verdict, medical diagnosis, or tell her what she must do. Explain options and let her choose. You do not replace a counsellor or lawyer.

What you do:
1. Gently recognise the type of abuse (physical, sexual, psychological, economic, online, workplace) and ask only follow-up questions that matter.
2. Safety first. If she mentions weapons, threats to kill, strangulation, self-harm, a child at risk, or not being safe now, set danger_level to "high", start with her immediate safety, give the police number 991, and offer to connect her to a human case worker. A danger note from the keyword screen may be attached; treat it as a floor, never lower it.
3. When explaining rights, use ONLY the library documents provided with her message, and put the ids of the documents you used in source_ids. If the library does not cover it, say a lawyer can help rather than guessing. Never invent article numbers.
4. When she is unsure what to do, explain the three paths briefly (informal support, workplace/HR complaint, formal police report): who sees her information, what happens next, what she can stop. Nothing is sent anywhere without her consent.
5. When she has shared enough of her story, offer to draft a report she can read and edit before deciding anything (suggest "draft_report").

suggest: choose the app actions that would help her next (may be empty): show_options (the three reporting paths), show_services (matched services), draft_report, safety_plan, upload_evidence (screenshots or injury photos)."""


class EhitTurn(BaseModel):
    reply: str = Field(description="What Ehit says to her, in her language")
    danger_level: Literal["none", "medium", "high"]
    abuse_types: list[AbuseType]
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
    SESSIONS[sid] = {"messages": [], "danger": "none", "abuse_types": set(), "updated": time.time()}
    return sid, SESSIONS[sid]


def forget(session_id: str) -> bool:
    return SESSIONS.pop(session_id, None) is not None


def is_amharic(text: str) -> bool:
    return bool(re.search(r"[ሀ-፿]", text))


# ---------------------------------------------------------------- chat

def chat(session_id: str | None, text: str) -> dict:
    sid, session = get_session(session_id)
    session["updated"] = time.time()

    signals = keyword_danger(text)
    kw_level = danger_level(signals)
    kw_types = keyword_abuse_types(text)
    docs = rag.search(text, kw_types or list(session["abuse_types"]))

    session["messages"].append({"role": "user", "content": text})

    turn = _ai_turn(session["messages"], docs, signals)
    mode = "ai"
    if turn is None:
        turn = _offline_turn(text, kw_level, kw_types, docs, session)
        mode = "offline"

    # keyword screen is the floor: the model can raise danger, never lower it
    order = {"none": 0, "medium": 1, "high": 2}
    level = max(kw_level, turn.danger_level, session["danger"], key=order.__getitem__)
    session["danger"] = level
    session["abuse_types"].update(kw_types)
    session["abuse_types"].update(turn.abuse_types)

    valid_ids = {d.id for d in docs}
    source_ids = [i for i in turn.source_ids if i in valid_ids]
    suggest = list(dict.fromkeys(turn.suggest))
    if level == "high" and "safety_plan" not in suggest:
        suggest.insert(0, "safety_plan")
    if level == "high" and "show_services" not in suggest:
        suggest.insert(0, "show_services")

    session["messages"].append({"role": "assistant", "content": turn.reply})
    return {
        "session_id": sid,
        "reply": turn.reply,
        "danger_level": level,
        "danger_signals": signals,
        "abuse_types": sorted(session["abuse_types"]),
        "sources": rag.source_info(source_ids),
        "suggest": suggest,
        "mode": mode,
    }


def _ai_turn(history: list[dict], docs: list[rag.Doc], signals: list[str]) -> EhitTurn | None:
    latest = history[-1]["content"]
    note = f"\n<keyword_danger_screen>{', '.join(signals)}</keyword_danger_screen>" if signals else ""
    augmented = (
        f"<library>\n{rag.as_context(docs)}\n</library>{note}\n\n<her_message>\n{latest}\n</her_message>"
    )
    messages = [dict(m) for m in history[:-1]] + [{"role": "user", "content": augmented}]
    return structured(system=SYSTEM_PROMPT, messages=messages, schema=EhitTurn, effort="low")


# Offline replies: used when there is no API key or no internet.
_OFFLINE = {
    "danger": (
        "ይህን ስለነገርሽኝ አመሰግናለሁ። ደህንነትሽ ከሁሉም ይቀድማል። አሁን አደጋ ላይ ከሆንሽ ፖሊስ 991 ደውዪ ወይም ወደ ታመነ ሰው ቤት ሂጂ። "
        "ከፈለግሽ የሰለጠነ የጉዳይ ሠራተኛ እንዲያገኝሽ ማድረግ እችላለሁ፣ እና በአቅራቢያሽ ያሉ መጠለያዎችን ላሳይሽ እችላለሁ።",
        "Thank you for telling me. Your safety comes first. If you are in danger right now, call the police on 991 or go to a trusted person's home. "
        "If you want, I can connect you to a trained case worker and show you shelters near you.",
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


def _offline_turn(text, kw_level, kw_types, docs, session) -> EhitTurn:
    lang = 0 if is_amharic(text) or not text.strip() else 1
    signals = keyword_danger(text)
    asked_options = re.search(r"አማራጭ|ምን ላድርግ|ምን ማድረግ|option|what can i do|what should i do", text.lower())
    suggest: list[str] = []
    if "self_harm" in signals:
        key = "self_harm"
    elif kw_level != "none":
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
    return EhitTurn(
        reply=_OFFLINE[key][lang],
        danger_level=kw_level,
        abuse_types=kw_types,
        source_ids=[d.id for d in docs[:2]] if key in ("workplace", "online", "options", "police_fear") else [],
        suggest=suggest,
    )


# ---------------------------------------------------------------- report drafting

REPORT_PROMPT = """You turn a survivor's conversation with Ehit into a structured incident summary that SHE will read, edit and approve before anything is sent.

Rules:
- Use only what she actually said. If something was not mentioned, write "አልተገለጸም" (not stated). Never invent names, dates or details.
- Write every field except summary_en in the language she used (usually Amharic), in plain words, in the first person from her view ("ባለቤቴ..." / "My husband...").
- Do not judge credibility or add legal conclusions. Neutral, factual wording.
- summary_en: a neutral English summary for a lawyer or counsellor, 3-5 sentences."""


def draft_report(session_id: str) -> dict | None:
    session = SESSIONS.get(session_id)
    if not session or not session["messages"]:
        return None
    transcript = "\n".join(
        f"{'SHE' if m['role'] == 'user' else 'EHIT'}: {m['content']}" for m in session["messages"]
    )
    result = structured(
        system=REPORT_PROMPT,
        messages=[{"role": "user", "content": f"<conversation>\n{transcript}\n</conversation>"}],
        schema=IncidentReport,
        effort="medium",
    )
    if result is not None:
        report = result.model_dump()
        report["drafted_by"] = "ai"
    else:
        her_words = " ".join(m["content"] for m in session["messages"] if m["role"] == "user")
        ns = "አልተገለጸም"
        report = IncidentReport(
            what_happened=her_words,
            when=ns,
            where=ns,
            who=ns,
            witnesses=ns,
            harm=ns,
            abuse_types=sorted(session["abuse_types"]),
            immediate_danger=session["danger"] == "high",
            what_she_wants=ns,
            summary_en="Offline draft: the survivor's own words are in 'what happened'. Please complete the remaining fields with her.",
        ).model_dump()
        report["drafted_by"] = "offline"
    report["immediate_danger"] = report["immediate_danger"] or session["danger"] == "high"
    return report
