"""Privacy shield: identifying details are removed BEFORE any text reaches the AI.

Phone numbers, emails, links, social handles and long ID numbers are replaced
with placeholders like [PHONE_1]. The mapping stays in server memory for this
conversation only, so her own report can show the real details again, while
the AI provider never receives them.

This is a deterministic, local step: it runs even when the AI is offline.
"""
import re

# Order matters: links and emails before bare numbers.
_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("LINK", re.compile(r"(?:https?://|www\.|t\.me/)\S+", re.I)),
    ("EMAIL", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")),
    ("HANDLE", re.compile(r"(?<![\w@])@[A-Za-z][A-Za-z0-9_]{3,}")),
    # Ethiopian mobiles (09/07..., +251 9...), landlines (011 ...), and other
    # 9+ digit runs with optional spaces/dashes. Case numbers (NL-...) are letters, so untouched.
    ("PHONE", re.compile(r"(?<!\w)\+?\d[\d\s-]{7,}\d(?!\w)")),
]

LABELS = {
    "LINK": ("ሊንክ", "link"),
    "EMAIL": ("ኢሜይል", "email"),
    "HANDLE": ("የማኅበራዊ ሚዲያ ስም", "social media handle"),
    "PHONE": ("ስልክ ቁጥር", "phone number"),
}


def redact(text: str, vault: dict[str, str]) -> tuple[str, list[str]]:
    """Replace identifying details with placeholders.

    `vault` maps placeholder -> original and is updated in place; the same
    detail always gets the same placeholder within one conversation.
    Returns the redacted text and the kinds of details that were hidden.
    """
    reverse = {v: k for k, v in vault.items()}
    hidden: list[str] = []

    for kind, pattern in _PATTERNS:
        def _sub(m: re.Match) -> str:
            original = m.group(0)
            if kind == "PHONE" and len(re.sub(r"\D", "", original)) < 9:
                return original  # too short to be a phone number (a year, an amount)
            if original in reverse:
                tag = reverse[original]
            else:
                n = sum(1 for k in vault if k.startswith(f"[{kind}_")) + 1
                tag = f"[{kind}_{n}]"
                vault[tag] = original
                reverse[original] = tag
            hidden.append(kind)
            return tag

        text = pattern.sub(_sub, text)
    return text, sorted(set(hidden))


def restore(text: str, vault: dict[str, str]) -> str:
    """Put her real details back (only ever done locally, for her own view)."""
    for tag, original in vault.items():
        text = text.replace(tag, original)
    return text
