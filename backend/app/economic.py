"""Financial independence pathway: skills interview -> CV -> matched opportunities."""
import json
import re
from typing import Literal

from pydantic import BaseModel, Field

from .config import DATA_DIR
from .llm import structured

OPPORTUNITIES: list[dict] = json.loads((DATA_DIR / "opportunities.json").read_text(encoding="utf-8"))

SkillTag = Literal["sewing", "tailoring", "cooking", "selling", "hairdressing", "childcare", "bookkeeping", "cleaning", "computer"]

INTERVIEW_QUESTIONS = [
    {"id": "work", "am": "በቤት፣ በገበያ፣ በቤተ ክርስቲያን/በመስጊድ ወይም በማህበረሰብሽ ውስጥ ምን ዓይነት ሥራዎችን ሠርተሻል?", "en": "What work have you done at home, at market, at church/mosque or in your community?"},
    {"id": "enjoy", "am": "ከእነዚህ ውስጥ በጣም የምትወጂውና ጎበዝ የሆንሽበት የትኛው ነው?", "en": "Which of these do you enjoy most and are best at?"},
    {"id": "education", "am": "እስከ ስንተኛ ክፍል ተምረሻል? ማንኛውም ሰርተፊኬት አለሽ?", "en": "How far did you study? Do you have any certificates?"},
    {"id": "schedule", "am": "ሙሉ ቀን፣ ግማሽ ቀን ወይም በራስሽ ሰዓት መሥራት ትፈልጊያለሽ? የልጆች እንክብካቤ ያስፈልግሻል?", "en": "Do you want full-time, part-time or flexible work? Do you need childcare?"},
    {"id": "city", "am": "በየትኛው ከተማ ነው የምትኖሪው?", "en": "Which city do you live in?"},
]

_SKILL_PATTERNS = {
    "sewing": r"ስፌት|እሰፋ|መስፋት|ልብስ|sew",
    "tailoring": r"ስፌት|ልብስ ስፌት|ቀሚስ|tailor|dress",
    "cooking": r"ምግብ|ማብሰል|እንጀራ|ወጥ|ካፌ|cook|food|injera",
    "selling": r"መሸጥ|ገበያ|ንግድ|ሱቅ|ሸጥ|sell|market|shop|trade",
    "hairdressing": r"ፀጉር|ጸጉር|ሹሩባ|hair|braid",
    "childcare": r"ልጆች|ሕፃናት|ህፃናት|ልጅ ማሳደግ|child|baby|babysit",
    "bookkeeping": r"ሂሳብ|መዝገብ|ብር መቁጠር|account|bookkeep",
    "cleaning": r"ጽዳት|ፅዳት|ማጽዳት|clean",
    "computer": r"ኮምፒውተር|ኮምፒዩተር|computer|phone skills",
}


class CV(BaseModel):
    full_name: str = Field(description="name she gave, or empty string")
    skills: list[SkillTag]
    profile_am: str = Field(description="3-4 sentence professional profile in Amharic, confident and dignified")
    profile_en: str = Field(description="the same profile in English")
    experience_am: list[str] = Field(description="experience bullet points in Amharic; informal work counts")
    experience_en: list[str]
    education_am: str
    education_en: str
    schedule: Literal["full_time", "part_time", "flexible"]
    needs_childcare: bool
    city: str = Field(description="city in English, e.g. Addis Ababa")


CV_PROMPT = """You turn a woman's answers to a short skills interview into a dignified, professional CV in Amharic and English.
- Informal work is real experience: cooking for events, selling at market, hairdressing for neighbours, caring for children, keeping a family shop's books. Describe it in professional language without exaggerating or inventing employers, dates or qualifications.
- Never mention abuse, the app, or her personal situation in the CV.
- Pick skill tags only from the allowed list, based on what she said."""


def build_cv(answers: dict[str, str], name: str = "") -> dict:
    text = "\n".join(f"Q ({q['en']}): {answers.get(q['id'], '')}" for q in INTERVIEW_QUESTIONS)
    if name:
        text = f"Name: {name}\n" + text
    cv = structured(
        system=CV_PROMPT,
        messages=[{"role": "user", "content": text}],
        schema=CV,
        effort="medium",
    )
    mode = "ai"
    if cv is None:
        cv = _offline_cv(answers, name)
        mode = "offline"
    data = cv.model_dump()
    data["mode"] = mode
    return data


def _offline_cv(answers: dict[str, str], name: str) -> CV:
    # skills come from what she did, not from the schedule/childcare answer
    all_text = " ".join(answers.get(k, "") for k in ("work", "enjoy", "education")).lower()
    skills = [s for s, p in _SKILL_PATTERNS.items() if re.search(p, all_text)]
    sched_text = answers.get("schedule", "").lower()
    schedule = "flexible"
    if re.search(r"ሙሉ|full", sched_text):
        schedule = "full_time"
    elif re.search(r"ግማሽ|part", sched_text):
        schedule = "part_time"
    needs_childcare = bool(re.search(r"(ያስፈልገ|አዎ|yes|need)", sched_text)) and not re.search(r"አያስፈልግም|\bno\b", sched_text)
    city_raw = answers.get("city", "")
    city = "Adama" if re.search(r"አዳማ|adama|nazret|ናዝሬት", city_raw.lower()) else "Addis Ababa"
    work = answers.get("work", "").strip()
    return CV(
        full_name=name,
        skills=skills,
        profile_am=f"ታታሪ እና ኃላፊነት የሚሰማት ሠራተኛ። በተግባር የተገኘ ልምድ አላት፦ {work}። አዳዲስ ክህሎቶችን ለመማር ዝግጁ ነች።",
        profile_en=f"Hard-working and responsible worker with practical experience: {work}. Ready to learn new skills.",
        experience_am=[a for a in [answers.get("work", ""), answers.get("enjoy", "")] if a],
        experience_en=[a for a in [answers.get("work", ""), answers.get("enjoy", "")] if a],
        education_am=answers.get("education", ""),
        education_en=answers.get("education", ""),
        schedule=schedule,
        needs_childcare=needs_childcare,
        city=city,
    )


def match(cv: dict, limit: int = 3) -> list[dict]:
    skills = set(cv.get("skills", []))
    scored = []
    for o in OPPORTUNITIES:
        overlap = skills & set(o["skills"])
        if not overlap:
            continue
        score = 3 * len(overlap)
        why_am, why_en = ["ከክህሎትሽ ጋር ይስማማል"], ["matches your skills"]
        if o["city"] == cv.get("city"):
            score += 2
            why_am.append("በከተማሽ")
            why_en.append("in your city")
        if cv.get("schedule") == o["schedule"] or o["schedule"] == "flexible":
            score += 1
            why_am.append("ከጊዜሽ ጋር ይስማማል")
            why_en.append("fits your schedule")
        if cv.get("needs_childcare"):
            if o["childcare"]:
                score += 2
                why_am.append("የልጆች እንክብካቤ አለው")
                why_en.append("childcare available")
            else:
                score -= 1
        scored.append({**o, "score": score, "why_am": "፤ ".join(why_am), "why_en": "; ".join(why_en)})
    scored.sort(key=lambda o: o["score"], reverse=True)
    # prefer variety: one training, one job, one self-employment when possible
    picked, kinds = [], set()
    for o in scored:
        if o["kind"] not in kinds:
            picked.append(o)
            kinds.add(o["kind"])
    for o in scored:
        if len(picked) >= limit:
            break
        if o not in picked:
            picked.append(o)
    return picked[:limit]
