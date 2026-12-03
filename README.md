# NÜLIANG — AI-powered survivor support platform

**ሪፖርት አድርጊ። አገግሚ። ሕይወትሽን እንደገና ገንቢ። · Report. Recover. Rebuild.**

Amharic-first platform for survivors of gender-based violence: talk to **Ehit (እህት)** by voice or text, keep evidence in an encrypted vault, draft a report she approves, get matched to services, and build a CV toward financial independence. It is built for the Biruh-Enat Women's Tech Innovation Hackathon 2026 (Track: Reporting GBV and Accessing Support).

## Run it

```bash
./start.sh          # backend on :8000, app on http://localhost:3000
```

Open http://localhost:3000. You'll see a calculator. **Type `2026` then `=`** to open NÜLIANG (change the code with `NEXT_PUBLIC_UNLOCK_CODE`).

### Turning on the AI (Claude)

```bash
cp backend/.env.example backend/.env   # then put your key in ANTHROPIC_API_KEY
```

Without a key, or if the internet drops, everything still works in **offline mode** using rule-based fallbacks: keyword danger detection, prepared Amharic replies, keyword evidence labels and template CVs. The header shows "ከመስመር ውጭ ሁነታ" (offline mode) when that happens. For the demo, set `AI_MODE=offline` to rehearse the no-internet backup.

## What works (Saturday MVP checklist)

| MVP item | Status | Where |
|---|---|---|
| Amharic-first web app, disguised calculator, quick exit (button / Esc / shake) | ✅ | `frontend/components/Calculator.tsx`, `Nuliang.tsx` |
| Ehit chat in Amharic, voice input + read-aloud, danger detection, rights answers with sources (RAG over 8 docs) | ✅ | `backend/app/ehit.py`, `safety.py`, `rag.py`, `data/library/` |
| "Draft my report" → she edits → chooses path with consent → case number + PIN | ✅ | `ReportView.tsx`, `routers/cases.py` |
| Evidence upload → Claude vision OCR + label → encrypted storage, SHA-256, timestamp → timeline | ✅ | `Evidence.tsx`, `evidence_ai.py`, `vault.py` |
| Smart routing to 8 sample services, each with "why" | ✅ | `routing.py`, `data/services.json` |
| Skills interview → Amharic/English CV → 3 matched opportunities | ✅ | `Rebuild.tsx`, `economic.py`, `data/opportunities.json` |
| Track my case, tamper-evident (hash-chained) history, delete-all-my-data | ✅ | `Track.tsx`, `routers/cases.py` |

**Slides/designs only (roadmap):** USSD menu, Telegram bot, workplace HR dashboard, on-device intimate-image hashing (PDQ/StopNCII), Afaan Oromoo and Tigrinya.

## Architecture

```
Browser (Next.js 16, Tailwind, Noto Sans Ethiopic)          all state in memory only
   │  /api/*  (proxied by Next.js - one origin, no CORS)
   ▼
FastAPI  ── ehit.py ──── safety.py (keyword floor, every message)
   │        └─ rag.py (char n-gram TF-IDF over data/library/*.md)
   │     ── evidence_ai.py (Claude vision) ── vault.py (Fernet + SHA-256)
   │     ── routing.py / economic.py
   │     ── llm.py → Claude API (claude-opus-5-5, structured outputs, offline fallback)
   ▼
SQLite (default) or PostgreSQL via DATABASE_URL
```

Privacy choices in the code:
- **Chats are never written to the database.** They live in server memory, expire after 2 hours, and are deleted by "ይህን ውይይት እርሳ" or by quick exit.
- **No localStorage or cookies.** Refreshing the page or a quick exit wipes everything, and the browser tab title is always "Calculator".
- **Evidence** is encrypted at rest. Its SHA-256 is taken from the original bytes before anything else touches them, and `/evidence/{id}/verify` re-hashes the file to prove it is unchanged. Shared copies have EXIF/GPS stripped.
- **Consent is enforced by the API**: a police report or HR complaint is rejected unless she ticked the matching consent box.
- **Danger keywords are a floor**: the LLM can raise the danger level but never lower it.
- Case history is a **hash chain**, so any edit to a past event is detectable (`history_intact`).

## Team ownership

| Role | Files |
|---|---|
| AI lead | `backend/app/ehit.py` (prompts), `safety.py`, `rag.py`, `data/library/` |
| Backend | `backend/app/routers/`, `models.py`, `vault.py`, `routing.py` |
| Frontend | `frontend/components/`, `frontend/lib/i18n.ts` (all UI text, am + en) |
| Vision / speech | `backend/app/evidence_ai.py`, `frontend/lib/speech.ts` |
| Pitch / research | `backend/app/data/` (legal summaries, services, opportunities) |

## Before the demo: must do

1. **Have native speakers review all Amharic** in `frontend/lib/i18n.ts`, `backend/app/ehit.py` (offline replies) and `data/library/`.
2. **Have a lawyer check the legal summaries.** Article numbers in `data/library/` are a best-effort draft and every file says so.
3. **Services and opportunities are sample data** (marked "(ናሙና)" / "sample" and flagged `verified: false`). Only 991 (police) and 907 (ambulance) are real numbers. Replace them with verified partner data.
4. Voice input uses the browser's Web Speech API (`am-ET`). Use **Chrome** on the demo phone and test the mic on the venue Wi-Fi. If it fails, type instead.
5. Record a backup video of the full flow.

## Demo script ("Meet Tigist")

1. Calculator → `2026 =` → NÜLIANG opens.
2. Ehit: *ባለቤቴ ይመታኛል፣ ግን ፖሊስ ጋር መሄድ እፈራለሁ።* → kind reply, sources shown, no-police services offered.
3. *ትናንት ማታ ቢላ ይዞ ልገድልሽ አለኝ* → red safety banner, call 991, request case worker.
4. Evidence: upload a Telegram screenshot → text read, labelled "threat"/"blackmail", SHA-256 fingerprint → "verify unchanged".
5. "ሪፖርቴን አዘጋጂልኝ" → edit → choose path (each path explains who sees what) → PIN → case number + 3 matched services.
6. Rebuild: "ልብስ እሰፋለሁ" → CV in Amharic + English → tailoring training, job and cooperative.
7. Shake the phone (or press ✕ / Esc) → it's a calculator again.
