"""Guided interview: how Ehit talks when no AI model is available.

Instead of fixed replies in a fixed order, Ehit keeps track of which parts of her
report it already knows (who, when, where, harm, witnesses, what she wants):

- it says briefly what it just noted from her message ("I've noted: yesterday, at home"),
- asks ONLY for the next thing still missing, never for something she already said,
- never asks the same question twice (if she skips it, that is her choice),
- a short answer to a question is recorded for that field even when the
  keyword patterns would not recognise it ("in the kitchen" -> where),
- when enough is known, offers to draft the report.

Everything is local, instant, free, and works the same in all four languages.
Afaan Oromoo and Tigrinya wording is best effort and needs native-speaker review.
"""
import re

from . import extract

SLOTS = ["who", "when", "where", "harm", "witnesses", "what_she_wants"]
_MAX_ANSWER_WORDS = 15

QUESTIONS: dict[str, dict[str, str]] = {
    "am": {
        "who": "ይህን ያደረገብሽ ማን ነው? ለምሳሌ ባለቤትሽ፣ አለቃሽ ወይም የማታውቂው ሰው።",
        "when": "ይህ መቼ ነበር የተፈጠረው? ግምታዊ ቀን ቢሆንም ይረዳል።",
        "where": "የት ነበር የተፈጠረው? ለምሳሌ ቤት፣ ሥራ ቦታ ወይም መንገድ ላይ።",
        "harm": "ተጎድተሻል? ቁስል፣ ህመም ካለ ወይም ሐኪም ጋር መሄድ ካስፈለገሽ ንገሪኝ።",
        "witnesses": "ያየ ወይም የሰማ ሰው አለ? ወይም መልዕክቶች ወይም ፎቶዎች አሉሽ?",
        "what_she_wants": "አሁን ምን እንዲሆን ትፈልጊያለሽ? ለምሳሌ ጥበቃ፣ የሕግ ምክር ወይም ማውራት ብቻ።",
    },
    "en": {
        "who": "Who did this to you? For example your husband, a boss, or someone you don't know.",
        "when": "When did this happen? Even an approximate day helps.",
        "where": "Where did it happen? For example at home, at work, or on the street.",
        "harm": "Were you hurt? Tell me about any injuries, pain, or a visit to a clinic.",
        "witnesses": "Did anyone see or hear it? Or do you have messages or photos?",
        "what_she_wants": "What would you like to happen now? For example protection, legal advice, or just to talk.",
    },
    "om": {
        "who": "Kana kan sitti raawwate eenyu? Fakkeenyaaf abbaa manaa kee, hogganaa kee, ykn nama hin beekne.",
        "when": "Kun yoom ta'e? Guyyaan tilmaamaa illee ni gargaara.",
        "where": "Eessatti ta'e? Fakkeenyaaf mana, bakka hojii ykn daandii irratti.",
        "harm": "Miidhamteettaa? Madaa, dhukkubbii ykn mana yaalaa deemuu yoo jiraate natti himi.",
        "witnesses": "Namni arge ykn dhaga'e jiraa? Ykn ergaa ykn suuraa qabdaa?",
        "what_she_wants": "Amma maal akka ta'u barbaadda? Fakkeenyaaf eegumsa, gorsa seeraa, ykn haasa'uu qofa.",
    },
    "ti": {
        "who": "እዚ ዝገበረልኪ መን እዩ? ንኣብነት ሰብኣይኪ፣ ሓላፊኺ ወይ ዘይትፈልጥዮ ሰብ።",
        "when": "እዚ መዓስ እዩ ኣጋጢሙ? ግምታዊ መዓልቲ እውን ይሕግዝ።",
        "where": "ኣበይ እዩ ኣጋጢሙ? ንኣብነት ኣብ ገዛ፣ ኣብ ስራሕ ወይ ኣብ መገዲ።",
        "harm": "ተጐዲእኪ ዲኺ? ቁስሊ፣ ቃንዛ ወይ ናብ ሕክምና ምኻድ እንተ ኣድልዩ ንገርኒ።",
        "witnesses": "ዝረኣየ ወይ ዝሰምዐ ሰብ ኣሎ ዶ? ወይ መልእኽቲ ወይ ስእሊ ኣሎኪ ዶ?",
        "what_she_wants": "ሕጂ እንታይ ክኸውን ትደልዪ? ንኣብነት ሓለዋ፣ ሕጋዊ ምኽሪ፣ ወይ ምዝራብ ጥራይ።",
    },
}

OPENING = {
    "am": "ይህን ስለነገርሽኝ አመሰግናለሁ። ጥፋቱ ያንቺ አይደለም።",
    "en": "Thank you for telling me. It is not your fault.",
    "om": "Waan natti himteef galatoomi. Kun balleessaa kee miti.",
    "ti": "ስለ ዝነገርክኒ የቐንየለይ። እዚ ጌጋኺ ኣይኮነን።",
}

ACK = {"am": "መዝግቤዋለሁ፦ {items}።", "en": "I've noted: {items}.", "om": "Galmeesseera: {items}.", "ti": "መዝጊበዮ፦ {items}።"}
_SEP = {"am": "፣ ", "ti": "፣ ", "en": ", ", "om": ", "}

# fields too long to read back: acknowledged by name
ACK_LABELS = {
    "am": {"harm": "የደረሰብሽ ጉዳት", "witnesses": "ምስክሮች", "what_she_wants": "የምትፈልጊው"},
    "en": {"harm": "the harm you described", "witnesses": "who saw it", "what_she_wants": "what you want"},
    "om": {"harm": "miidhaa si irra ga'e", "witnesses": "ragaa", "what_she_wants": "waan barbaaddu"},
    "ti": {"harm": "ዝወረደኪ ጉድኣት", "witnesses": "ምስክራት", "what_she_wants": "እትደልይዮ"},
}

DONE = {
    "am": "እስካሁን የነገርሽኝ ሪፖርት ለመጀመር በቂ ነው። ከፈለግሽ ሪፖርት ላዘጋጅልሽ እችላለሁ፤ አንብበሽ ታስተካክዪዋለሽ፣ ያለ ፈቃድሽ ወደ የትም አይላክም።",
    "en": "What you've told me is enough to start a report. If you like, I can draft it; you read and edit it, and it goes nowhere without your consent.",
    "om": "Waan natti himte gabaasa jalqabuuf ga'aa dha. Yoo barbaadde gabaasa siif qopheessuu nan danda'a; ati dubbiftee sirreessita, eyyama kee malee eessayyuu hin ergamu.",
    "ti": "ዝነገርክኒ ጸብጻብ ንምጅማር ይኣክል። እንተ ደሊኺ ጸብጻብ ከዳልወልኪ እኽእል፤ ኣንቢብኪ ተስተኻኽልዮ፣ ብዘይ ፍቓድኪ ናብ ዝኾነ ኣይለኣኽን።",
}

LISTENING = {
    "am": "እየሰማሁሽ ነው። ሌላ መጨመር የምትፈልጊው ነገር ካለ ንገሪኝ፣ ወይም «ሪፖርቴን አዘጋጂልኝ» ን ተጫኚ።",
    "en": "I'm listening. Tell me anything else you want to add, or tap \"Draft my report\".",
    "om": "Si dhaggeeffachaan jira. Waan dabalachuu barbaaddu yoo jiraate natti himi, ykn \"Gabaasa koo qopheessi\" tuqi.",
    "ti": "እሰምዓኪ ኣለኹ። ክትውስኽዮ እትደልዪ ነገር እንተሎ ንገርኒ፣ ወይ «ጸብጻበይ ኣዳልዊ» ጠውቒ።",
}


def _state(session: dict) -> dict:
    return session.setdefault("interview", {"asked": None, "asked_slots": [], "answers": {}, "acked": [], "short_replies": [], "done_said": False})


def _found(texts: list[str], lang: str, answers: dict[str, str]) -> dict[str, str]:
    found = {k: v for k, v in extract.extract(texts, lang).items() if v}
    for slot, answer in answers.items():
        found.setdefault(slot, answer)
    return found


def record_answer(session: dict, text: str, lang: str) -> None:
    """Her message answers the question Ehit just asked: keep it for that field."""
    st = _state(session)
    slot = st["asked"]
    st["asked"] = None
    if not slot or not text.strip() or text.strip().endswith(("?", "፧")):
        return
    if len(text.split()) > _MAX_ANSWER_WORDS:
        return  # a long message is a new part of her story; the patterns read it
    st["short_replies"].append(text.strip())
    # only when her words fit no field at all: if she answered something else
    # ("I want protection" after "were you hurt?"), the patterns already put it in the right field
    if not any(extract.extract([text], lang).values()):
        st["answers"][slot] = text.strip()


def answers(session: dict) -> dict[str, str]:
    return dict(_state(session)["answers"])


def _short(slot: str, value: str, lang: str) -> str:
    if slot in ACK_LABELS[lang]:
        return ACK_LABELS[lang][slot]
    value = value.split(" — ")[0].split("፤")[0].split("፣")[0]  # "yesterday — <date>" -> "yesterday"
    words = value.split()
    return " ".join(words[:6]) + ("…" if len(words) > 6 else "")


def next_reply(session: dict, her_texts: list[str], lang: str, opening: bool) -> tuple[str, bool]:
    """Reply that acknowledges what is new and asks for the next missing field.
    Returns (reply, ready_to_draft)."""
    lang = lang if lang in QUESTIONS else "am"
    st = _state(session)
    now = _found(her_texts, lang, st["answers"])
    # read back only what her LATEST message added (short, and it shows she was heard)
    latest = set(_found(her_texts[-1:], lang, {})) | {s for s, v in st["answers"].items() if her_texts and v == her_texts[-1].strip()}
    new = [s for s in SLOTS if s in latest and s not in st["acked"]]
    st["acked"] += new

    parts = [OPENING[lang]] if opening else []
    if new and not opening:
        parts.append(ACK[lang].format(items=_SEP[lang].join(_short(s, now[s], lang) for s in new)))

    missing = [s for s in SLOTS if s not in now and s not in st["asked_slots"]]
    if missing:
        slot = missing[0]
        st["asked"] = slot
        st["asked_slots"].append(slot)
        parts.append(QUESTIONS[lang][slot])
        ready = len(now) >= 3
    elif not st["done_said"]:
        st["done_said"] = True
        parts.append(DONE[lang])
        ready = True
    else:
        parts.append(LISTENING[lang])
        ready = True
    return " ".join(parts), ready


def skip(session: dict) -> None:
    """A safety or information reply was given instead: no question pending."""
    _state(session)["asked"] = None


# ---------------------------------------------------------------- offline report helpers

_PEOPLE_EN = [
    (r"የቀድሞ ባሌ|ex[- ]?husband", "ex-husband"),
    (r"የእንጀራ አባቴ|stepfather", "stepfather"),
    (r"ባለቤቴ|ባሌ|husband|abbaan manaa|dhii?rsi|ሰብኣየይ|ሰብኣይ", "husband"),
    (r"ፍቅረኛዬ|boyfriend|jaallataa", "boyfriend"),
    (r"እጮኛዬ|fianc", "fiancé"),
    (r"partner", "partner"),
    (r"አለቃዬ|ሱፐርቫይዘሬ|ኃላፊዬ|supervisor|manager|boss|hogganaa", "supervisor"),
    (r"ቀጣሪዬ|አሠሪዬ|አሰሪዬ|employer", "employer"),
    (r"የሥራ ባልደረባዬ|colleague", "colleague"),
    (r"አባቴ|father|ኣቦይ", "father"),
    (r"ወንድሜ|brother|ኣሕዋየ", "brother"),
    (r"የአጎቴ ልጅ|cousin", "cousin"),
    (r"አጎቴ|uncle", "uncle"),
    (r"ጎረቤቴ|neighbou?r", "neighbour"),
    (r"አስተማሪዬ|መምህሬ|teacher", "teacher"),
    (r"landlord", "landlord"),
    (r"የማላውቀው ሰው|stranger|someone i don'?t know", "a stranger"),
]
_PLACES_EN = [
    (r"ኩሽና|ማድቤት|kitchen", "the kitchen"),
    (r"መኝታ ቤት|bedroom", "the bedroom"),
    (r"ቤት(?! ጽሕፈት)|ቤታ|ቤቴ|ቤቱ|\bhome\b|\bmana\b|ገዛ", "home"),
    (r"ሥራ ቦታ|ስራ ቦታ|workplace|\bat work\b|hojii", "the workplace"),
    (r"ቢሮ|office|ቤት ጽሕፈት", "an office"),
    (r"ፋብሪካ|factory", "a factory"),
    (r"ትምህርት ቤት|school|ዩኒቨርሲቲ|university", "a school or university"),
    (r"መንገድ|street|daandii", "the street"),
    (r"ገበያ|market|gabaa", "a market"),
    (r"ታክሲ|taxi|ባስ|\bbus\b", "public transport"),
    (r"ቴሌግራም|telegram", "Telegram"),
    (r"ፌስቡክ|facebook", "Facebook"),
    (r"ቲክቶክ|tiktok", "TikTok"),
    (r"ኦንላይን|online", "online"),
]
_WANTS_EN = [
    (r"ጥበቃ|protect|eegumsa|ሓለዋ", "protection"),
    (r"ሕግ|legal|lawyer|seera|ሕጋዊ", "legal advice"),
    (r"ፍቺ|ልለየው|divorce|leave him|separat", "separation or divorce"),
    (r"እንዲያቆም|stop|dhaabuu", "the abuse to stop"),
    (r"ምክር|counsel|someone to talk|to talk|gorsa|ምኽሪ", "counselling or someone to talk to"),
    (r"መጠለያ|shelter|safe place", "a safe place to stay"),
    (r"ሐኪም|ሆስፒታል|doctor|hospital|clinic", "medical care"),
    (r"ሥራ|job|work", "help with work or income"),
]


def _english(value: str, table: list[tuple[str, str]]) -> list[str]:
    out = []
    for pattern, en in table:
        if re.search(pattern, value, flags=re.I) and en not in out:
            out.append(en)
    return out


def summary_en(report: dict, abuse_types: list[str], risk_labels: list[str], danger: bool, not_stated: set[str]) -> str:
    """A neutral English summary for a professional, built only from the fields of her report."""
    def has(field: str) -> str:
        v = (report.get(field) or "").strip()
        return "" if not v or v.lower() in not_stated else v

    types = ", ".join(abuse_types)
    who = _english(has("who"), _PEOPLE_EN)
    where = _english(has("where"), _PLACES_EN)
    date = re.search(r"\d{1,2} [A-Z][a-z]{2} \d{4}", has("when"))
    s = f"She reports {types} abuse" if abuse_types else "She reached out for support"
    s += f" by her {' / '.join(who)}" if who and who != ["a stranger"] else " by a stranger" if who else ""
    online = [w for w in where if w in ("Telegram", "Facebook", "TikTok", "online")]
    offline = [w for w in where if w not in online]
    s += " " + ", ".join(("in " if w in ("the kitchen", "the bedroom") else "at ") + w for w in offline) if offline else ""
    s += (" online" if online == ["online"] else f" on {', '.join(w for w in online if w != 'online')}") if online else ""
    s += f", on or around {date.group(0)}." if date else (", time described as: " + has("when").split(" — ")[0] + "." if has("when") else "; date not stated.")
    parts = [s]
    harm = has("harm")
    if harm:
        parts.append("She describes physical harm or injuries (see her words above).")
    if "Choking or strangling" in risk_labels:
        parts.append("Strangulation reported: a medical check is advised even without visible marks.")
    w = has("witnesses")
    if w:
        parts.append("She says no one witnessed it." if re.search(extract._NO_WITNESS, w, flags=re.I) else "A witness or evidence is mentioned.")
    if risk_labels:
        parts.append("Warning signs: " + ", ".join(lbl.lower() for lbl in risk_labels) + ".")
    wants = _english(has("what_she_wants"), _WANTS_EN)
    if wants:
        parts.append("She asks for: " + ", ".join(wants) + ".")
    if danger:
        parts.append("She may be in immediate danger: prioritise contact.")
    parts.append("Drafted offline from her own words; confirm details with her.")
    return " ".join(parts)


def narrative(her_texts: list[str], session: dict, wants: str) -> str:
    """'What happened' in her own words: her story sentences, without her questions,
    the wishes already in 'what she wants', and very short answers to Ehit's questions
    ("last Friday", "in the kitchen"), which are already in their own fields."""
    st = _state(session)
    skip = {a for a in st["short_replies"] if len(a.split()) <= 5} | set(st["answers"].values())
    keep: list[str] = []
    for t in her_texts:
        if t.strip() in skip or t.startswith("[She shared a photo"):
            continue
        for sent in extract._sentences(t):
            if sent.endswith(("?", "፧")) or (sent in wants and not re.search(extract._HARM, sent, flags=re.I)):
                continue
            if not re.search(r"[.!።]$", sent):  # a sentence without an ending: give it one
                sent += "።" if re.search(r"[ሀ-፿]", sent) else "."
            sent = sent[0].upper() + sent[1:]
            if sent not in keep:
                keep.append(sent)
    return " ".join(keep) or "\n".join(her_texts)
