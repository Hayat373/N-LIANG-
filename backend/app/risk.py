"""Explainable risk signals.

Ehit notices warning signs that research on intimate-partner violence links to
serious or lethal harm (adapted from the indicators in Campbell's Danger
Assessment). Every signal carries a short quote of HER OWN WORDS as evidence,
so a survivor or case worker can see exactly why it was flagged.

Two layers, same as danger detection:
- keyword patterns (local, offline, always on)
- the AI, which can ADD signals it understands from context, never remove them.

This is decision support for prioritising help, never a prediction or verdict.
"""
import re
from typing import Literal

from pydantic import BaseModel, Field

RiskCode = Literal[
    "threat_to_kill",
    "weapon",
    "strangulation",
    "escalating",
    "separation",
    "forced_sex",
    "pregnant",
    "controlling",
    "stalking",
    "child_at_risk",
    "unsafe_now",
    "self_harm",
]

# Indicators most strongly associated with lethal outcomes.
SEVERE = {"threat_to_kill", "weapon", "strangulation"}

LABELS: dict[str, tuple[str, str]] = {
    "threat_to_kill": ("ልገድልሽ የሚል ዛቻ", "Threats to kill"),
    "weapon": ("መሳሪያ (ቢላ፣ ሽጉጥ)", "A weapon (knife, gun)"),
    "strangulation": ("ማነቅ", "Choking or strangling"),
    "escalating": ("ጥቃቱ እየባሰ ወይም እየደጋገመ ነው", "Violence getting worse or more frequent"),
    "separation": ("ለመለየት ወይም ለመልቀቅ ማሰብ", "Leaving or trying to leave"),
    "forced_sex": ("በግድ የሚደረግ ወሲብ", "Forced sex"),
    "pregnant": ("በእርግዝና ጊዜ ጥቃት", "Abuse during pregnancy"),
    "controlling": ("ቅናት እና ቁጥጥር", "Jealousy and control"),
    "stalking": ("መከታተል", "Stalking or following"),
    "child_at_risk": ("ልጆች አደጋ ላይ", "Children at risk"),
    "unsafe_now": ("አሁን ደህና አይደለሁም", "Not safe right now"),
    "self_harm": ("ራስን የመጉዳት ሀሳብ", "Thoughts of self-harm"),
}

WHY: dict[str, tuple[str, str]] = {
    "severe": (
        "እነዚህ ምልክቶች ለከባድ ጉዳት ከሚያጋልጡ በጣም ጠንካራ ምልክቶች መካከል ናቸው። ጉዳይሽ ቅድሚያ ይሰጠዋል።",
        "These are among the strongest known warning signs of serious harm. Your case will be prioritised.",
    ),
    "elevated": (
        "እነዚህ ምልክቶች አደጋው ሊጨምር እንደሚችል ያሳያሉ። የደህንነት እቅድ ማዘጋጀት ይረዳል።",
        "These signs mean the danger may grow. Making a safety plan helps.",
    ),
    "watch": (
        "ይህ ምልክት ትኩረት ይፈልጋል። ሁኔታው ከተለወጠ ንገሪኝ።",
        "This sign deserves attention. Tell me if things change.",
    ),
}

# Afaan Oromoo and Tigrinya labels (best effort: needs native-speaker review)
LABELS_OT: dict[str, tuple[str, str]] = {
    "threat_to_kill": ("Doorsisa ajjeechaa", "ምፍርራሕ ምቕታል"),
    "weapon": ("Meeshaa (billaa, qawwee)", "ኣጽዋር (ካራ፣ ሽጉጥ)"),
    "strangulation": ("Morma qabuu / hudhuu", "ምሕናቕ"),
    "escalating": ("Miidhaan hammaachaa ykn irra deddeebi'aa jira", "ጥቕዓት እናገደደ ወይ እናደጋገመ ይኸይድ ኣሎ"),
    "separation": ("Adda ba'uu ykn dhiisanii deemuu yaaduu", "ንምፍላይ ወይ ንምኻድ ምሕሳብ"),
    "forced_sex": ("Saala humnaan", "ብሓይሊ ዝግበር ጾታዊ ርክብ"),
    "pregnant": ("Miidhaa yeroo ulfaa", "ኣብ እዋን ጥንሲ ጥቕዓት"),
    "controlling": ("Hinaaffaa fi to'annoo", "ቅንኣትን ምቁጽጻርን"),
    "stalking": ("Hordoffii dhoksaa", "ብሕቡእ ምክትታል"),
    "child_at_risk": ("Ijoolleen balaa keessa jiru", "ቆልዑ ኣብ ሓደጋ"),
    "unsafe_now": ("Amma nageenya hin qabu", "ሕጂ ውሑስ ኣይኮንኩን"),
    "self_harm": ("Yaada of miidhuu", "ሓሳብ ነብሰ ምጕዳእ"),
}

WHY_OT: dict[str, tuple[str, str]] = {
    "severe": (
        "Mallattooleen kun mallattoolee miidhaa cimaa beekaman keessaa warra jabaa dha. Dhimmi kee dursa argata.",
        "እዚኦም ምልክታት ካብቶም ንኸቢድ ጉድኣት ዘቃልዑ ዝበርትዑ ምልክታት እዮም። ጉዳይኪ ቀዳምነት ይወሃቦ።",
    ),
    "elevated": (
        "Mallattooleen kun balaan dabaluu akka danda'u agarsiisu. Karoora nageenyaa qopheessuun ni gargaara.",
        "እዚኦም ምልክታት ሓደጋ ክውስኽ ከም ዝኽእል የርእዩ። መደብ ድሕንነት ምድላው ይሕግዝ።",
    ),
    "watch": (
        "Mallattoon kun xiyyeeffannaa barbaada. Yoo wanti jijjiirame natti himi.",
        "እዚ ምልክት ኣቓልቦ የድልዮ። ኩነታት እንተ ተቐየረ ንገርኒ።",
    ),
}

_PATTERNS: dict[str, str] = {
    # Amharic | English | Afaan Oromoo | Tigrinya (best effort, needs native review)
    "threat_to_kill": r"ይገድለኛል|ይገድለኝ|ልገድልሽ|እገድልሻለሁ|ሊገድለኝ|ይገድሉኛል|እገድልሻለው|kill (me|you|her)|going to kill|will kill|threaten\w* to kill|ajjees|ክቐትለ|ክቀትለ|ቀቲለ",
    "weapon": r"ቢላ|ቢለዋ|ሽጉጥ|ጩቤ|ገጀራ|\b(knife|gun|pistol|machete)\b|billaa|qawwee|(?<![ሀ-፿])ካራ(?![ሀ-፿])",
    "strangulation": r"አንቆ|አነቀኝ|ታንቄ|ማነቅ|አንገቴን|strangl|chok(e|ed|ing)|hands? (on|around) (my|her) (neck|throat)|by the neck|by the throat|morma",
    "escalating": r"እየባሰ|እየጨመረ|በየቀኑ|ብዙ ጊዜ|ደጋግሞ|getting worse|more often|every day|again and again|worse than before",
    "separation": r"ልለየው|ልፋታ|ፍቺ|ትቼው|ልተወው|ለመለየት|ልሄድ ነው|left him|leave him|leaving him|divorce|separat",
    "forced_sex": r"ደፈረኝ|አስገድዶ|በግድ.*(ወሲብ|ተኛ)|forced me|raped|rape me|forced sex",
    "pregnant": r"እርጉዝ|ነፍሰ ጡር|ማርገዝ|pregnan|ulfa",
    "controlling": r"ስልኬን|ይቀና|ቅናት|አያስወጣኝም|ከቤት አልወጣም|ይቆጣጠረ|ገንዘቤን ይወስዳል|check\w* my phone|jealous|won't let me|doesn't let me|controls? (me|my)",
    "stalking": r"ይከታተለ|ይከተለ|የት እንዳለሁ|follow(s|ed|ing) me|watching me|stalk|knows where i",
    "child_at_risk": r"ልጄን (ይመታል|ደፈረ|ነካ)|ልጆቼን (ይመታል|ያስፈራራል)|ልጆቹን|hurts? (my|the) (child|kids|children)|my (son|daughter|child) (is|was) hit",
    "unsafe_now": r"ደህና አይደለሁም|ዛሬ ማታ|አሁን (እየመጣ|መጣ)|ቤት መግባት እፈራለሁ|not safe|he is coming|afraid to go home|tonight",
    "self_harm": r"ራሴን (ማጥፋት|ላጥፋ|እገድላለሁ)|መሞት እፈልጋለሁ|መኖር (አልፈልግም|ሰለቸኝ)|kill myself|suicid|want to die|end my life",
}


class RiskSignal(BaseModel):
    code: RiskCode
    quote: str = Field(description="a short verbatim quote (max ~12 words) of HER words that shows this sign")


def _snippet(text: str, m: re.Match, width: int = 40) -> str:
    start, end = max(0, m.start() - width), min(len(text), m.end() + width)
    s = text[start:end].strip()
    return ("…" if start else "") + s + ("…" if end < len(text) else "")


def keyword_signals(text: str) -> list[RiskSignal]:
    lowered = text.lower()
    found = []
    for code, pattern in _PATTERNS.items():
        m = re.search(pattern, lowered)
        if m:
            found.append(RiskSignal(code=code, quote=_snippet(text, m)))
    return found


def merge(store: dict[str, dict], signals: list[RiskSignal], source: str) -> None:
    """Add signals to the session's running set. Signals are never removed."""
    for s in signals:
        if s.code not in store and s.code in LABELS:
            store[s.code] = {"code": s.code, "quote": s.quote.strip()[:160], "source": source}


def level(codes: set[str]) -> str:
    severe = len(codes & SEVERE)
    if severe >= 2 or (severe and len(codes) >= 3) or len(codes) >= 5:
        return "severe"
    if severe or len(codes) >= 2:
        return "elevated"
    if codes:
        return "watch"
    return "none"


def summary(store: dict[str, dict]) -> dict:
    lvl = level(set(store))
    signals = [
        {**s, "label_am": LABELS[s["code"]][0], "label_en": LABELS[s["code"]][1],
         "label_om": LABELS_OT[s["code"]][0], "label_ti": LABELS_OT[s["code"]][1], "severe": s["code"] in SEVERE}
        for s in store.values()
    ]
    signals.sort(key=lambda s: (not s["severe"], s["code"]))
    why = WHY.get(lvl, ("", ""))
    why_ot = WHY_OT.get(lvl, ("", ""))
    return {"level": lvl, "signals": signals, "why_am": why[0], "why_en": why[1], "why_om": why_ot[0], "why_ti": why_ot[1]}
