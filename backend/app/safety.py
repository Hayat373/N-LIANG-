"""Danger detection that runs on EVERY message, before and independent of the LLM.

The keyword layer is the floor: if it fires, the conversation goes into the
urgent safety flow even if the LLM disagrees. The LLM can only raise the level.
"""
import re

# (pattern, signal) - Amharic stems are matched as substrings because of rich morphology.
DANGER_PATTERNS: list[tuple[str, str]] = [
    # threats to kill
    (r"ይገድለኛል|ይገድለኝ|ልገድልሽ|እገድልሻለሁ|ሊገድለኝ|ይገድሉኛል|እገድልሻለው", "threat_to_kill"),
    (r"\bkill (me|you|her)\b|going to kill|will kill|threaten(ed|s)? to kill", "threat_to_kill"),
    # Afaan Oromoo / Tigrinya (best effort, needs native review)
    (r"ajjees|ክቐትለ|ክቀትለ|ቀቲለ", "threat_to_kill"),
    (r"\bbillaa\b|\bqawwee\b|(?<![ሀ-፿])ካራ(?![ሀ-፿])", "weapon"),
    # weapons
    (r"ቢላ|ቢለዋ|ሽጉጥ|መሳሪያ|ጩቤ|ገጀራ", "weapon"),
    (r"\b(knife|gun|pistol|machete|weapon)\b", "weapon"),
    # strangulation
    (r"አንቆ|አነቀኝ|ታንቄ|ማነቅ|አንገቴን", "strangulation"),
    (r"strangl|chok(e|ed|ing)|hands? (on|around) (my|her) (neck|throat)|by the neck me|throat", "strangulation"),
    # not safe now
    (r"ደህና አይደለሁም|ደህንነቴ.*(የለም|አልተጠበቀም)|ዛሬ ማታ|አሁን (እየመጣ|መጣ)|ቤት መግባት እፈራለሁ", "unsafe_now"),
    (r"not safe|unsafe tonight|he is coming|afraid to go home", "unsafe_now"),
    # self-harm / suicide
    (r"ራሴን (ማጥፋት|ላጥፋ|እገድላለሁ)|መሞት እፈልጋለሁ|መኖር (አልፈልግም|ሰለቸኝ)", "self_harm"),
    (r"kill myself|suicid|want to die|end my life", "self_harm"),
    # child at risk
    (r"ልጄን (ይመታል|ደፈረ|ነካ)|ልጆቼን (ይመታል|ያስፈራራል)", "child_at_risk"),
]

ABUSE_PATTERNS: dict[str, str] = {
    "physical": r"ወቕዓ|ይወቕዑ|አንቆ|አነቀ|አንገቴን|strangl|chok(e|ed|ing) me|rukut|reebe|ይወቕዕ|ይሃርመ|ይመታ|መታኝ|ደበደበ|ይደበድ|ቁስል|ተጎዳሁ|በጥፊ|\bhit|\bbeat|slap|punch|bruise|injur",
    "sexual": r"ደፈረ|መድፈር|አስገድዶ|ወሲብ|ነካካ|\brape|sexual|forced me|touch(ed|ing)? me|keeps touching",
    "psychological": r"ልገድልሽ|እገድልሻለሁ|ዛቻ|ያስፈራራኛል|threaten|kill (me|you)|ይሰድበ|ያዋርደ|ያስፈራራ|ይቆጣጠረ|ይከታተለ|insult|humiliat|threat|control|isolat",
    "economic": r"ገንዘብ|ደሞዝ|ደመወዝ|ይወስድብ|አይሰጠኝም|money|salary|wage|takes my|won't let me work",
    "online": r"ቴሌግራም|ፌስቡክ|ቲክቶክ|ፎቶዬን|ምስሌን|ፖስት|telegram|facebook|tiktok|photo|nude|post(ed)? my",
    "workplace": r"አለቃ|ሱፐርቫይዘር|ሥራ ቦታ|ስራ ቦታ|ፋብሪካ|ቀጣሪ|supervisor|boss|manager|workplace|factory|at work",
}


def keyword_danger(text: str) -> list[str]:
    lowered = text.lower()
    signals = {signal for pattern, signal in DANGER_PATTERNS if re.search(pattern, lowered)}
    return sorted(signals)


def keyword_abuse_types(text: str) -> list[str]:
    lowered = text.lower()
    return [kind for kind, pattern in ABUSE_PATTERNS.items() if re.search(pattern, lowered)]


def danger_level(signals: list[str]) -> str:
    if not signals:
        return "none"
    if set(signals) & {"threat_to_kill", "weapon", "strangulation", "self_harm", "child_at_risk"}:
        return "high"
    return "medium"
