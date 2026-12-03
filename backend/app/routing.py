"""Smart routing: rank services from the directory and explain WHY each was suggested."""
import json

from .config import DATA_DIR

SERVICES: list[dict] = json.loads((DATA_DIR / "services.json").read_text(encoding="utf-8"))

TYPE_LABELS = {
    "physical": ("አካላዊ ጥቃት", "physical abuse"),
    "sexual": ("ወሲባዊ ጥቃት", "sexual violence"),
    "psychological": ("ሥነ-ልቦናዊ ጥቃት", "psychological abuse"),
    "economic": ("ኢኮኖሚያዊ ጥቃት", "economic abuse"),
    "online": ("የኦንላይን ጥቃት", "online abuse"),
    "workplace": ("የሥራ ቦታ ትንኮሳ", "workplace harassment"),
}


def recommend(
    abuse_types: list[str],
    urgency: str = "normal",
    city: str = "Addis Ababa",
    language: str = "am",
    avoid_police: bool = False,
    limit: int = 3,
) -> list[dict]:
    results = []
    for s in SERVICES:
        score = 0.0
        why_am, why_en = [], []
        matched = [t for t in abuse_types if t in s["abuse_types"]]
        if matched:
            score += 2 + len(matched)
            am = "፣ ".join(TYPE_LABELS[t][0] for t in matched if t in TYPE_LABELS)
            en = ", ".join(TYPE_LABELS[t][1] for t in matched if t in TYPE_LABELS)
            why_am.append(f"ለ{am} ድጋፍ ይሰጣል")
            why_en.append(f"supports {en}")
        elif abuse_types:
            score -= 1
        if s["city"] == city:
            score += 2
            why_am.append("በከተማሽ ይገኛል")
            why_en.append("in your city")
        elif s["city"] == "Online":
            score += 1
            why_am.append("በስልክ/ኦንላይን ይገኛል")
            why_en.append("reachable by phone/online")
        else:
            score -= 2
        if language in s["languages"]:
            score += 1
            why_am.append("በቋንቋሽ ያገለግላል")
            why_en.append("serves in your language")
        if urgency == "high" and s.get("urgent"):
            score += 4
            why_am.insert(0, "አስቸኳይ፣ 24 ሰዓት")
            why_en.insert(0, "urgent, 24 hours")
        if s["involves_police"]:
            if avoid_police and urgency != "high":
                score -= 5
            elif avoid_police:
                score -= 1
        else:
            why_am.append("ፖሊስ ሳያሳትፍ")
            why_en.append("no police involvement")
        results.append({**s, "score": round(score, 1), "why_am": "፤ ".join(why_am), "why_en": "; ".join(why_en)})
    results.sort(key=lambda r: r["score"], reverse=True)
    return results[:limit]
