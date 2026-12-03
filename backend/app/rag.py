"""Retrieval over the curated legal/service library.

Uses character n-gram TF-IDF, which works for Ge'ez script without a tokenizer
and needs no embedding API. Swap for pgvector embeddings after the hackathon.
"""
import math
import re
from collections import Counter
from dataclasses import dataclass, field

from .config import DATA_DIR

LIBRARY_DIR = DATA_DIR / "library"


@dataclass
class Doc:
    id: str
    title_am: str
    title_en: str
    source: str
    tags: list[str]
    text_am: str
    text_en: str
    vector: dict[str, float] = field(default_factory=dict)


def _parse(path) -> Doc:
    raw = path.read_text(encoding="utf-8")
    _, header, body = raw.split("---", 2)
    meta = {}
    for line in header.strip().splitlines():
        key, value = line.split(":", 1)
        meta[key.strip()] = value.strip()
    parts = re.split(r"^## (?:English)\s*$", body, flags=re.M)
    text_am = parts[0].replace("## አማርኛ", "").strip()
    text_en = parts[1].strip() if len(parts) > 1 else ""
    return Doc(
        id=meta["id"],
        title_am=meta["title_am"],
        title_en=meta["title_en"],
        source=meta["source"],
        tags=[t.strip() for t in meta.get("tags", "").split(",") if t.strip()],
        text_am=text_am,
        text_en=text_en,
    )


def _ngrams(text: str) -> Counter:
    text = re.sub(r"[^\w\s]", " ", text.lower())
    grams: Counter = Counter()
    for word in text.split():
        padded = f" {word} "
        for n in (2, 3):
            for i in range(len(padded) - n + 1):
                grams[padded[i : i + n]] += 1
    return grams


DOCS: list[Doc] = [_parse(p) for p in sorted(LIBRARY_DIR.glob("*.md"))]
_df: Counter = Counter()
for _d in DOCS:
    _df.update(set(_ngrams(f"{_d.title_am} {_d.title_en} {_d.text_am} {_d.text_en}")))
_N = len(DOCS)


def _tfidf(grams: Counter) -> dict[str, float]:
    vec = {g: (1 + math.log(c)) * math.log((_N + 1) / (_df.get(g, 0) + 1)) for g, c in grams.items()}
    norm = math.sqrt(sum(v * v for v in vec.values())) or 1.0
    return {g: v / norm for g, v in vec.items()}


for _d in DOCS:
    _d.vector = _tfidf(_ngrams(f"{_d.title_am} {_d.title_en} {_d.text_am} {_d.text_en}"))

DOCS_BY_ID = {d.id: d for d in DOCS}


def search(query: str, abuse_types: list[str] | None = None, k: int = 3) -> list[Doc]:
    q = _tfidf(_ngrams(query))
    scored = []
    for d in DOCS:
        score = sum(w * d.vector.get(g, 0.0) for g, w in q.items())
        if abuse_types:
            score += 0.05 * len(set(abuse_types) & set(d.tags))
        scored.append((score, d))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [d for _, d in scored[:k]]


def as_context(docs: list[Doc]) -> str:
    blocks = []
    for d in docs:
        blocks.append(
            f'<document id="{d.id}" source="{d.source}">\n{d.title_am} / {d.title_en}\n\n{d.text_am}\n\n{d.text_en}\n</document>'
        )
    return "\n\n".join(blocks)


def source_info(doc_ids: list[str]) -> list[dict]:
    return [
        {"id": d.id, "title_am": d.title_am, "title_en": d.title_en, "source": d.source}
        for i in doc_ids
        if (d := DOCS_BY_ID.get(i))
    ]
