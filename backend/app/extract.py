"""Offline report extraction: pulls when / where / who / witnesses / harm / what
she wants out of HER OWN words, with no AI and no internet.

Used for the offline report draft, and to fill any field the AI left as
"not stated" when her words do contain it. Only her words are ever copied;
nothing is invented. Relative dates ("last night") are resolved to a real
date and shown in both the Ethiopian and Gregorian calendars.
"""
import re
from datetime import date, timedelta

ETH_MONTHS = ["መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜ"]
_ETH_EPOCH = 1723856  # Amete Mihret epoch offset used by the standard JDN algorithm


def to_ethiopian(d: date) -> tuple[int, int, int]:
    """Gregorian -> Ethiopian (year, month 1-13, day)."""
    jdn = d.toordinal() + 1721425
    r = (jdn - _ETH_EPOCH) % 1461
    n = r % 365 + 365 * (r // 1460)
    year = 4 * ((jdn - _ETH_EPOCH) // 1461) + r // 365 - r // 1460
    return year, n // 30 + 1, n % 30 + 1


def format_date(d: date, lang: str) -> str:
    y, m, day = to_ethiopian(d)
    greg = d.strftime("%d %b %Y").lstrip("0")
    if lang in ("am", "ti"):
        return f"{ETH_MONTHS[m - 1]} {day} ቀን {y} ዓ.ም ({greg})"
    return f"{greg} ({ETH_MONTHS[m - 1]} {day}, {y} E.C.)"


# (pattern, days ago) - most specific first
_RELATIVE: list[tuple[str, int]] = [
    (r"ከትናንት ወዲያ|day before yesterday|kaleessa dura", 2),
    (r"ትናንት(ና)?\s*(ማታ|ምሽት|ሌሊት)|last night|yesterday (night|evening)|edana|ትማሊ\s*ምሸት|ትማሊ ለይቲ", 1),
    (r"ትናንት|yesterday|kaleessa|ትማሊ", 1),
    (r"ዛሬ|today|this (morning|afternoon|evening)|har'?a|ሎሚ", 0),
]
_N_DAYS_AGO = r"ከ\s*(\d+)\s*ቀን\s*በፊት|(\d+)\s*days? ago|guyyaa\s*(\d+)\s*dura"
_VAGUE = r"ባለፈው\s*(ሳምንት|ወር|ዓመት|አመት)|last (week|month|year)|(ሰኞ|ማክሰኞ|ረቡዕ|ሐሙስ|ሀሙስ|ዓርብ|አርብ|ቅዳሜ|እሁድ)|((last|this|on|past) )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)|ጠዋት|ከሰዓት|ማታ|ሌሊት|morning|evening|at night|ለ\s*\d+\s*(ዓመት|አመት|ወር)|for \d+ (years?|months?)|ሁሌ|always|every (day|night|week)|በየቀኑ"
_EXPLICIT = (
    r"\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b"
    r"|(" + "|".join(ETH_MONTHS) + r")\s*\d{1,2}"
    r"|\b\d{1,2}\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*"
    r"|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}"
)

_PLACES = (
    r"ኩሽና|ማድቤት|መኝታ ቤት|ሳሎን|ግቢ|(?<!ባለ)(?:ቤት|ቤታ|ቤቴ|ቤቱ)|ሥራ ቦታ|ስራ ቦታ|ቢሮ|ፋብሪካ|ትምህርት ቤት|ዩኒቨርሲቲ|መንገድ|ገበያ|ታክሲ|ባስ|ሆቴል|ቤተ ክርስቲያን|መስጊድ|ሜዳ|ጫካ|ኦንላይን|ቴሌግራም|ፌስቡክ|ቲክቶክ"
    r"|አዲስ አበባ|ቦሌ|ፒያሳ|መርካቶ|ለቡ|ሰሚት|ኮተቤ|ቃሊቲ|ልደታ|ጎፋ|ካዛንቺስ|አያት|ጀሞ|አዳማ|ናዝሬት|ባህር ዳር|ባሕር ዳር|ሀዋሳ|ሐዋሳ|መቀሌ|ጅማ|ድሬ ዳዋ|ጎንደር|ደሴ|ሻሸመኔ|ቢሾፍቱ"
    r"|kitchen|bedroom|living room|bathroom|compound|\bin (his|the|a) car\b|\bat home\b|\bhome\b|\bat work\b|workplace|office|factory|school|university|street|market|taxi|\bbus\b|hotel|church|mosque|online|telegram|facebook|tiktok"
    r"|addis ababa|bole|piassa|merkato|adama|bahir dar|hawassa|mekelle|jimma|dire dawa|gondar"
    r"|\bmana\b|hojii|daandii|gabaa|ገዛ|ቤት ጽሕፈት"
)
_PEOPLE = (
    r"ባለቤቴ|ባሌ|የቀድሞ ባሌ|ፍቅረኛዬ|ጓደኛዬ|እጮኛዬ|አለቃዬ|ሱፐርቫይዘሬ|ኃላፊዬ|ቀጣሪዬ|አሠሪዬ|አሰሪዬ|አባቴ|የእንጀራ አባቴ|ወንድሜ|አጎቴ|የአጎቴ ልጅ|ጎረቤቴ|አስተማሪዬ|መምህሬ|የሥራ ባልደረባዬ|የማላውቀው ሰው|ደንበኛ"
    r"|\bmy (ex[- ]?husband|husband|ex|boyfriend|ex[- ]?boyfriend|partner|fianc[eé]e?|boss|manager|supervisor|employer|father|stepfather|brother|uncle|cousin|neighbou?r|teacher|colleague|landlord)\b|\ba stranger\b|\bsomeone i don'?t know\b"
    r"|abbaan manaa koo|dhirsi koo|dhiirsi koo|jaallataan koo|hogganaan koo|ሰብኣየይ|ሰብኣይ|ኣሕዋየ|ኣቦይ"
)
_WITNESS = r"ያየ|አይቷል|አይታለች|አይተዋል|ሰምተዋል|ሰምቷል|ምስክር|ጎረቤቶች|saw (it|him|what|me)|witness|heard (it|us|me)|was there|neighbou?rs? (saw|heard)|arge|ርእዩ|ሰሚዖም"
_NO_WITNESS = r"ማንም (አላየም|የለም|አልሰማም)|ብቻዬን ነበርኩ|no one (saw|was there|heard)|nobody (saw|was there|heard)|i was alone"
_HARM = r"ቁስል|ቆሰለ|ደም|ደማ|ተሰበረ|ሰበረ|አበጠ|እብጠት|ህመም|ሕመም|ያመኛል|ሆስፒታል|ጤና ጣቢያ|ጉዳት|ተጎዳ|አንቆ|አነቀኝ|ራሴን ሳትኩ|ፀነስኩ|bruise|bleed|blood|broken|broke my|swollen|pain|hurt|injur|hospital|clinic|stitches|scar|choked|strangl|passed out|unconscious|pregnant|madaa|dhukkub|ቁስሊ|ደም"
_WANTS = r"እፈልጋለሁ|አልፈልግም|ይፈልጋል ብዬ|እርዱኝ|እርዳታ|ፍቺ|ልለየው|ጥበቃ|i want|i don'?t want|i need|i wish|help me|divorce|protect|barbaada|ደሊየ"

_SELF_HARM = r"want to die|kill myself|end my life|መሞት እፈልጋለሁ|ራሴን"
_SENT_SPLIT = re.compile(r"(?<=[።!?.፧\n])\s*")


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENT_SPLIT.split(text) if s.strip()]


def _phrases(text: str, pattern: str) -> list[str]:
    """Whole words (with their prefixes/suffixes) that contain a match."""
    out: list[str] = []
    for m in re.finditer(pattern, text, flags=re.I):
        start, end = m.start(), m.end()
        while start > 0 and not re.match(r"[\s።፣፤!?.,]", text[start - 1]):
            start -= 1
        while end < len(text) and not re.match(r"[\s።፣፤!?.,]", text[end]):
            end += 1
        phrase = text[start:end].strip()
        if phrase and phrase.lower() not in (p.lower() for p in out):
            out.append(phrase)
    return out


def _sentences_with(texts: list[str], pattern: str, limit: int = 3) -> list[str]:
    found: list[str] = []
    for t in texts:
        for s in _sentences(t):
            if re.search(pattern, s, flags=re.I) and s not in found:
                found.append(s)
    return found[:limit]


def extract_when(texts: list[str], lang: str, today: date | None = None) -> str:
    today = today or date.today()
    parts: list[str] = []
    joined = " ".join(texts)
    for t in texts:
        m = re.search(_N_DAYS_AGO, t, flags=re.I)
        if m:
            n = int(next(g for g in m.groups() if g))
            parts.append(f"{m.group(0)} — {format_date(today - timedelta(days=n), lang)}")
            continue
        for pattern, days in _RELATIVE:
            m = re.search(pattern, t, flags=re.I)
            if m:
                parts.append(f"{m.group(0)} — {format_date(today - timedelta(days=days), lang)}")
                break
    parts += [m.group(0) for m in re.finditer(_EXPLICIT, joined, flags=re.I)]
    parts += _phrases(joined, _VAGUE) if not parts else []
    return "፤ ".join(dict.fromkeys(parts))


def extract(texts: list[str], lang: str, today: date | None = None) -> dict[str, str]:
    """Fields found in her words; a field is '' when her words do not contain it."""
    joined = " ".join(texts)
    no_witness = _sentences_with(texts, _NO_WITNESS, 1)
    witness_sents = _sentences_with(texts, _WITNESS, 10)
    # a person named only in a witness sentence ("my neighbour saw it") did not cause the harm
    harm_side = " ".join(s for t in texts for s in _sentences(t) if s not in witness_sents)
    sep = "፣ " if lang in ("am", "ti") else ", "
    return {
        "when": extract_when(texts, lang, today),
        "where": sep.join(_phrases(joined, _PLACES)[:4]),
        "who": sep.join(_phrases(harm_side, _PEOPLE)[:3]),
        "witnesses": " ".join(no_witness or witness_sents[:2]),
        "harm": " ".join(_sentences_with(texts, _HARM)),
        "what_she_wants": " ".join(
            s for s in _sentences_with(texts, _WANTS, 3) if not re.search(_SELF_HARM, s, flags=re.I)
        ),
    }
