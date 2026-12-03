"""USSD channel: Ehit on any basic feature phone, no internet or smartphone needed.

Speaks the standard USSD gateway protocol (form fields sessionId, serviceCode,
phoneNumber, text; reply starts with "CON" to continue or "END" to finish),
so it can be connected to a telecom USSD gateway (e.g. Africa's Talking or an
operator's own) without code changes.

Why USSD for survivors: nothing is saved in the phone's inbox or gallery, it
works on the cheapest phones and on 2G, and the first screen looks like a
neutral health-information menu.

Privacy: the phone number is never stored or logged. The conversation lives
in memory only, like the app chat, and is deleted when she chooses Exit.
"""
from fastapi import APIRouter, Form
from fastapi.responses import PlainTextResponse

from .. import ehit
from ..routing import recommend

router = APIRouter(prefix="/ussd", tags=["ussd"])

# USSD session id -> Ehit session id (memory only)
_SESSIONS: dict[str, str] = {}

T = {
    "am": {
        "menu": "1. በሚስጥር አውሪ (እህት)\n2. እርዳታ ፈልጊ\n3. የአስቸኳይ ቁጥሮች\n4. የደህንነት ምክር\n0. ውጣ",
        "ask": "ምን ሆነ? በራስሽ ቃላት ጻፊ። ምንም አይቀመጥም።",
        "more": "\n\n(መልስ ጻፊ · 0 ውጣ)",
        "numbers": "ፖሊስ 991\nአምቡላንስ 907\nነፃ የጾታዊ ጥቃት መስመር 7711\nEWLA ነፃ የሕግ እርዳታ 0115508394",
        "tip": "ሚስጥራዊ ቃል ከታመነ ሰው ጋር ተስማሙ። ስትልኪው እርዳታ እንደሚያስፈልግሽ ያውቃል።",
        "help": "ለአንቺ የተመረጡ፦",
        "bye": "አመሰግናለሁ። ጤና ይስጥልኝ።",
        "invalid": "ትክክል ያልሆነ ምርጫ።",
    },
    "en": {
        "menu": "1. Talk privately (Ehit)\n2. Find help\n3. Emergency numbers\n4. Safety tip\n0. Exit",
        "ask": "What happened? Write in your own words. Nothing is saved.",
        "more": "\n\n(Reply · 0 Exit)",
        "numbers": "Police 991\nAmbulance 907\nFree GBV helpline 7711\nEWLA free legal aid 0115508394",
        "tip": "Agree a code word with someone you trust. When you send it, they know you need help.",
        "help": "Matched for you:",
        "bye": "Thank you. Stay well.",
        "invalid": "Invalid choice.",
    },
    # Afaan Oromoo and Tigrinya: best effort, needs native-speaker review
    "om": {
        "menu": "1. Dhoksaan haasa'i (Ehit)\n2. Gargaarsa barbaadi\n3. Lakkoofsota hatattamaa\n4. Gorsa nageenyaa\n0. Ba'i",
        "ask": "Maaltu ta'e? Jecha keetiin barreessi. Homtuu hin kuufamu.",
        "more": "\n\n(Deebisi · 0 Ba'i)",
        "numbers": "Poolisii 991\nAmbulaansii 907\nSarara GBV bilisaa 7711\nEWLA gargaarsa seeraa bilisaa 0115508394",
        "tip": "Nama amanattu waliin jecha icciitii walii galaa. Yeroo ergitu, gargaarsa akka barbaaddu beeku.",
        "help": "Siif filatame:",
        "bye": "Galatoomi. Nagaan turi.",
        "invalid": "Filannoo dogoggoraa.",
    },
    "ti": {
        "menu": "1. ብምስጢር ተዛረቢ (እህት)\n2. ሓገዝ ድለዪ\n3. ቁጽሪ ህጹጽ እዋን\n4. ምኽሪ ድሕንነት\n0. ውጺ",
        "ask": "እንታይ ኮይኑ? ብቃላትኪ ጽሓፊ። ዝዕቀብ የለን።",
        "more": "\n\n(መልሲ ጽሓፊ · 0 ውጺ)",
        "numbers": "ፖሊስ 991\nኣምቡላንስ 907\nናጻ መስመር ጾታዊ ዓመጽ 7711\nEWLA ናጻ ሕጋዊ ሓገዝ 0115508394",
        "tip": "ምስ እትኣምንዮ ሰብ ምስጢራዊ ቃል ተሰማምዑ። ምስ ለኣኽክዮ፣ ሓገዝ ከም እተድልየኪ ይፈልጥ።",
        "help": "ንዓኺ ዝተመርጹ፦",
        "bye": "የቐንየለይ። ጽቡቕ ጸንሒ።",
        "invalid": "ጌጋ ምርጫ።",
    },
}

# Neutral first screen: looks like a health information line.
WELCOME = "ጤና መረጃ · Health info\n1. አማርኛ\n2. Afaan Oromoo\n3. ትግርኛ\n4. English"


def _reply(kind: str, body: str) -> PlainTextResponse:
    return PlainTextResponse(f"{kind} {body}")


def _end(ussd_id: str, body: str) -> PlainTextResponse:
    sid = _SESSIONS.pop(ussd_id, None)
    if sid:
        ehit.forget(sid)
    return _reply("END", body)


@router.post("", response_class=PlainTextResponse)
def ussd(
    sessionId: str = Form(...),
    text: str = Form(""),
    serviceCode: str = Form(""),  # noqa: ARG001 - part of the gateway protocol
    phoneNumber: str = Form(""),  # noqa: ARG001 - deliberately never stored or logged
):
    parts = text.split("*") if text else []
    if not parts:
        return _reply("CON", WELCOME)

    lang = {"1": "am", "2": "om", "3": "ti", "4": "en"}.get(parts[0])
    if lang is None:
        return _reply("CON", WELCOME)
    t = T[lang]
    if len(parts) == 1:
        return _reply("CON", t["menu"])

    choice = parts[1]
    if choice == "0":
        return _end(sessionId, t["bye"])
    if choice == "3":
        return _end(sessionId, t["numbers"])
    if choice == "4":
        return _end(sessionId, t["tip"])
    if choice == "2":
        sid = _SESSIONS.get(sessionId)
        session = ehit.SESSIONS.get(sid or "")
        types = sorted(session["abuse_types"]) if session else []
        urgency = "high" if session and session["danger"] == "high" else "normal"
        base = "en" if lang in ("en", "om") else "am"  # service names exist in Amharic and English
        services = [s for s in recommend(types, urgency, avoid_police=True, language=base, limit=8) if s["verified"]][:3]
        lines = [f"{s['name_am'] if base == 'am' else s['name_en']}: {s['contact']}" for s in services]
        return _end(sessionId, t["help"] + "\n" + "\n".join(lines))
    if choice != "1":
        return _reply("CON", t["invalid"] + "\n" + t["menu"])

    # Talk to Ehit: every segment after "1*1" is one message from her.
    messages = parts[2:]
    if not messages:
        return _reply("CON", t["ask"])
    latest = messages[-1].strip()
    if latest == "0":
        return _end(sessionId, t["bye"])
    if not latest:
        return _reply("CON", t["ask"])

    result = ehit.chat(_SESSIONS.get(sessionId), latest[:500], channel="ussd", ui_lang=lang)
    _SESSIONS[sessionId] = result["session_id"]
    reply = result["reply"]
    if result["danger_level"] == "high" and "991" not in reply:
        reply += " 991 · 7711"
    return _reply("CON", reply + t["more"])
