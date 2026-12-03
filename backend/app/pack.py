"""Evidence pack: one PDF a lawyer, one-stop centre or court can use.

- her approved report (her own words) and the warning signs with her quotes
- every evidence item in time order: when it was sealed, category, labels,
  AI description (clearly marked as AI), text read from it, and its SHA-256
- an injury timeline: injury photos side by side in date order ("day 0, day 3...")
- an integrity page: a manifest of all fingerprints, and one fingerprint for the
  whole manifest, so anyone can check nothing was added, removed or changed

Photos in the PDF are re-drawn from pixels only, so location (GPS) and device data
never appear. The SHA-256 always refers to the sealed ORIGINAL in the vault.
Headings are bilingual (Amharic / English); her content stays in her language.
"""
import hashlib
import io
from datetime import datetime, timezone
from typing import Callable

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from PIL import Image, ImageOps

from .config import DATA_DIR
from .extract import format_date

FONTS = DATA_DIR / "fonts"

PLUM = (91, 42, 110)
INK = (36, 23, 44)
GREY = (110, 100, 116)
LINE = (225, 216, 228)
DANGER = (180, 35, 24)

FIELD_LABELS = [
    ("what_happened", "ምን ተፈጠረ", "What happened"),
    ("when", "መቼ", "When"),
    ("where", "የት", "Where"),
    ("who", "ማን", "Who caused harm"),
    ("witnesses", "ምስክሮች", "Witnesses"),
    ("harm", "ጉዳት", "Harm / injuries"),
    ("what_she_wants", "የምትፈልገው", "What she wants"),
]
CATEGORY = {
    "screenshot_messages": "የመልዕክት ስክሪንሾት · Message screenshot",
    "injury_photo": "የጉዳት ፎቶ · Injury photo",
    "damaged_property": "የተጎዳ ንብረት · Damaged property",
    "document": "ሰነድ · Document",
    "other": "ሌላ · Other",
}

def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _when(dt: datetime) -> str:
    dt = _utc(dt)
    return f"{dt:%Y-%m-%d %H:%M} UTC · {format_date(dt.date(), 'am')}"


def manifest(items) -> tuple[str, str]:
    lines = "\n".join(f"{e.id}|{e.sha256}|{_utc(e.uploaded_at).isoformat()}" for e in items)
    return lines, hashlib.sha256(lines.encode()).hexdigest()


class _PDF(FPDF):
    def __init__(self, reference: str | None):
        super().__init__(format="A4")
        self.reference = reference
        self.add_font("Noto", "", str(FONTS / "NotoSans-Regular.ttf"))
        self.add_font("Noto", "B", str(FONTS / "NotoSans-Bold.ttf"))
        self.add_font("Eth", "", str(FONTS / "NotoSansEthiopic-Regular.ttf"))
        self.add_font("Eth", "B", str(FONTS / "NotoSansEthiopic-Bold.ttf"))
        # Latin first, Ge'ez script falls back to the Ethiopic font
        self.set_fallback_fonts(["Eth"])
        self.set_auto_page_break(True, margin=18)
        self.set_margins(16, 16, 16)
        self.alias_nb_pages()

    def set_font(self, family=None, style="", size=0):
        # After a line written entirely in the fallback (Ge'ez) font, fpdf2 can keep that
        # font active while believing "Noto" is current, so the next set_font("Noto") is
        # skipped and Latin text gets wrong glyphs. Switching away first forces a real reset.
        if family == "Noto":
            super().set_font("Eth", style, size)
        super().set_font(family, style, size)

    def header(self):
        self.set_font("Noto", "", 8)
        self.set_text_color(*GREY)
        ref = f" · {self.reference}" if self.reference else ""
        self.cell(0, 5, f"NÜLIANG · ሚስጥራዊ የማስረጃ ጥቅል · Confidential evidence pack{ref}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_draw_color(*LINE)
        self.line(16, self.get_y() + 1, 194, self.get_y() + 1)
        self.ln(5)

    def footer(self):
        self.set_y(-13)
        self.set_font("Noto", "", 8)
        self.set_text_color(*GREY)
        self.cell(0, 5, f"{self.page_no()} / {{nb}}", align="C")

    # helpers -----------------------------------------------------------
    def h1(self, text: str):
        self.set_font("Noto", "B", 18)
        self.set_text_color(*PLUM)
        self.multi_cell(0, 9, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(2)

    def h2(self, text: str):
        if self.get_y() > 250:
            self.add_page()
        self.ln(3)
        self.set_font("Noto", "B", 13)
        self.set_text_color(*PLUM)
        self.multi_cell(0, 7, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(1)

    def label(self, text: str):
        self.set_font("Noto", "B", 9)
        self.set_text_color(*GREY)
        self.multi_cell(0, 5, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    def body(self, text: str, size: float = 10.5, color=INK):
        self.set_font("Noto", "", size)
        self.set_text_color(*color)
        self.multi_cell(0, size * 0.55, text or "—", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(1.5)

    def photo(self, data: bytes, max_w: float, max_h: float) -> None:
        """Pixels only: EXIF/GPS/device data cannot reach the PDF."""
        try:
            img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
        except Exception:
            return
        img.thumbnail((1400, 1400))
        w, h = img.size
        scale = min(max_w / w, max_h / h)
        if self.get_y() + h * scale > 279:
            self.add_page()
        self.image(img, w=w * scale, h=h * scale)
        self.ln(2)


def build_pack(
    items: list,
    report: dict | None,
    load: Callable[[str], bytes],
    reference: str | None = None,
) -> bytes:
    items = sorted(items, key=lambda e: _utc(e.uploaded_at))
    lines, manifest_hash = manifest(items)
    injuries = [e for e in items if e.category == "injury_photo" and e.content_type.startswith("image/")]
    now = datetime.now(timezone.utc)

    pdf = _PDF(reference)
    pdf.add_page()

    # ---- cover
    pdf.h1("የማስረጃ ጥቅል")
    pdf.h1("Evidence pack")
    pdf.label("የተዘጋጀበት · Prepared")
    pdf.body(_when(now))
    if reference:
        pdf.label("የጉዳይ ቁጥር · Case reference")
        pdf.body(reference)
    pdf.label("ይዘት · Contents")
    pdf.body(
        f"{len(items)} ማስረጃ · evidence item(s)   ·   {len(injuries)} የጉዳት ፎቶ · injury photo(s)   ·   "
        f"{'ሪፖርት አለ · report included' if report else 'ሪፖርት የለም · no report'}"
    )
    pdf.label("የጥቅሉ አሻራ · Pack fingerprint (SHA-256 of the manifest on the last page)")
    pdf.body(manifest_hash, size=9)
    pdf.ln(2)
    pdf.set_fill_color(246, 241, 247)
    pdf.set_font("Noto", "", 9.5)
    pdf.set_text_color(*INK)
    pdf.multi_cell(
        0, 5.2,
        "ይህ ጥቅል በተጎጂዋ ጥያቄ ተዘጋጅቷል። ሪፖርቱ የራሷ ቃላት ነው። «AI» የሚል ምልክት ያለባቸው መግለጫዎች በኮምፒውተር የተዘጋጁ ናቸው፤ የሕክምና ወይም የሕግ ውሳኔ አይደሉም።\n"
        "Prepared at the survivor's request. The report is in her own words. Descriptions marked «AI» were "
        "generated by software to help organise the evidence; they are not medical or legal findings. "
        "Photos here are copies with location and device data removed; each SHA-256 refers to the sealed original.",
        fill=True, padding=3, new_x=XPos.LMARGIN, new_y=YPos.NEXT,
    )

    # ---- her report
    if report:
        pdf.h2("1. የእሷ ሪፖርት · Her report")
        for key, am, en in FIELD_LABELS:
            value = (report.get(key) or "").strip()
            if value:
                pdf.label(f"{am} · {en}")
                pdf.body(value)
        types = report.get("abuse_types") or []
        if types:
            pdf.label("የጥቃት ዓይነት · Type of abuse")
            pdf.body(", ".join(types))
        if report.get("immediate_danger"):
            pdf.body("! አስቸኳይ አደጋ ሊኖር ይችላል · She may be in immediate danger", color=DANGER)
        risk = report.get("risk") or {}
        if risk.get("signals"):
            pdf.label(f"የአደጋ ምልክቶች · Warning signs ({risk.get('level', '')}) — each with her own words")
            for s in risk["signals"]:
                label = s.get("label_en") or s.get("code", "")
                pdf.body(f"• {label}: “{s.get('quote', '')}”", size=10)
        if report.get("summary_en"):
            pdf.label("Summary for professionals (English)")
            pdf.body(report["summary_en"])

    # ---- evidence timeline
    pdf.h2(f"{2 if report else 1}. የማስረጃ የጊዜ መስመር · Evidence timeline")
    if not items:
        pdf.body("ምንም ማስረጃ የለም · No evidence items.")
    for n, e in enumerate(items, 1):
        if pdf.get_y() > 235:
            pdf.add_page()
        pdf.set_draw_color(*LINE)
        pdf.line(16, pdf.get_y(), 194, pdf.get_y())
        pdf.ln(2)
        pdf.set_font("Noto", "B", 11)
        pdf.set_text_color(*INK)
        pdf.multi_cell(0, 6, f"#{n}  {CATEGORY.get(e.category, e.category)}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.body(f"የታሸገበት · Sealed: {_when(e.uploaded_at)}", size=9, color=GREY)
        labels = [lab for lab in (e.labels or []) if lab != "none"]
        if labels:
            pdf.body("Labels: " + ", ".join(labels), size=9.5, color=DANGER)
        ai = " (AI)" if e.analysed_by == "ai" else ""
        if e.summary_am:
            pdf.body(f"{e.summary_am}{ai}", size=10)
        if e.summary_en:
            pdf.body(f"{e.summary_en}{ai}", size=10)
        if e.extracted_text:
            pdf.label("በፋይሉ ላይ ያለ ጽሑፍ · Text in the file (verbatim)")
            pdf.body(e.extracted_text[:3000], size=9.5)
        if e.content_type.startswith("image/") and e.category != "injury_photo":
            try:
                pdf.photo(load(e.stored_path), max_w=120, max_h=110)
            except Exception:
                pass
        elif e.category == "injury_photo":
            pdf.body("ፎቶው በጉዳት የጊዜ መስመር ውስጥ ነው · photo shown in the injury timeline", size=9, color=GREY)
        pdf.body(f"SHA-256: {e.sha256}", size=8.5, color=GREY)

    # ---- injury timeline
    if injuries:
        pdf.add_page()
        pdf.h2("የጉዳት የጊዜ መስመር · Injury timeline")
        pdf.body(
            "ቁስሎች በቀናት ውስጥ ይለወጣሉ፤ ፎቶዎቹ በቀን ቅደም ተከተል ተቀምጠዋል። · Injuries change over days; "
            "photos are shown in date order. Descriptions are visual notes, not a medical diagnosis.",
            size=9.5, color=GREY,
        )
        first = _utc(injuries[0].uploaded_at)
        for e in injuries:
            day = (_utc(e.uploaded_at) - first).days
            if pdf.get_y() > 200:
                pdf.add_page()
            pdf.set_font("Noto", "B", 11.5)
            pdf.set_text_color(*PLUM)
            pdf.multi_cell(0, 6.5, f"ቀን · Day {day}   —   {_when(e.uploaded_at)}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            try:
                pdf.photo(load(e.stored_path), max_w=110, max_h=95)
            except Exception:
                pass
            notes = (e.details or {}).get("injuries") or []
            for inj in notes:
                pdf.body(f"• {inj.get('body_area', '')}: {inj.get('appearance', '')} ({inj.get('approx_size', '')}) (AI)", size=10)
            if not notes and (e.summary_en or e.summary_am):
                pdf.body((e.summary_am or e.summary_en) + (" (AI)" if e.analysed_by == "ai" else ""), size=10)
            pdf.body(f"SHA-256: {e.sha256}", size=8.5, color=GREY)

    # ---- integrity
    pdf.add_page()
    pdf.h2("የትክክለኛነት ማረጋገጫ · Integrity check")
    pdf.body(
        "እያንዳንዱ ፋይል ሲቀመጥ የማይለወጥ አሻራ (SHA-256) ተወስዶለታል። ዋናው ፋይል አንድ ፊደል ቢለወጥ እንኳ አሻራው ይለወጣል።\n"
        "Each file was fingerprinted (SHA-256) from its original bytes at the moment it was sealed, before any other "
        "processing. Changing even one byte of an original changes its fingerprint. To verify: obtain the original "
        "from the NÜLIANG vault (or ask the case worker to run “verify”) and compare its SHA-256 with the value below.",
        size=9.5,
    )
    pdf.set_font("Noto", "B", 9)
    pdf.set_text_color(*INK)
    pdf.cell(12, 6, "#", border="B")
    pdf.cell(40, 6, "Sealed (UTC)", border="B")
    pdf.cell(0, 6, "SHA-256 of the original", border="B", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font("Noto", "", 8)
    for n, e in enumerate(items, 1):
        pdf.cell(12, 5.5, str(n))
        pdf.cell(40, 5.5, f"{_utc(e.uploaded_at):%Y-%m-%d %H:%M}")
        pdf.cell(0, 5.5, e.sha256, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(3)
    pdf.label("Manifest (one line per item: id | sha256 | sealed at)")
    pdf.body(lines or "—", size=7.5, color=GREY)
    pdf.label("Pack fingerprint = SHA-256 of the manifest text above")
    pdf.body(manifest_hash, size=9)
    return bytes(pdf.output())
