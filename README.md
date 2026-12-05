# NÜLIANG — AI-powered survivor support platform

**ሪፖርት አድርጊ። አገግሚ። ሕይወትሽን እንደገና ገንቢ። · Report. Recover. Rebuild.**

Amharic-first platform for survivors of gender-based violence: talk to **Ehit (እህት)** by voice or text, keep evidence in an encrypted vault, draft a report she approves, get matched to services, and build a CV toward financial independence. It is built for the Biruh-Enat Women's Tech Innovation Hackathon 2026 (Track: Reporting GBV and Accessing Support).

## Run it

```bash
./start.sh          # backend on :8000, app on http://localhost:3000
```

Open http://localhost:3000. You'll see a calculator. **Type `2026` then `=`** to open NÜLIANG (change the code with `NEXT_PUBLIC_UNLOCK_CODE`).

### Natural voices (optional, free)

```bash
cd backend
.venv/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -r requirements-voice.txt
.venv/bin/python -m app.tts_download   # once, ~450 MB; afterwards works with no internet
```

Without this, English is read by the browser and other languages show "no voice for this language" instead of a wrong accent.

### Turning on the AI (Claude)

```bash
cp backend/.env.example backend/.env   # then put your key in ANTHROPIC_API_KEY
```

Without a key, or if the internet drops, everything still works in **offline mode**, free and instant: Ehit runs a **guided interview** (`interview.py`) in all four languages. It reads back what it noted from her words, asks only for the report details still missing (who, when, where, harm, witnesses, what she wants), never asks twice, and keeps short answers like "in the kitchen" in the right field. Then it drafts the report from her own words with an English summary for the case worker. Keyword danger detection, keyword evidence labels and template CVs work offline too.

*Why not a free local AI model?* We tested open models through Ollama (llama3.2 3B, gemma3 4B) on a normal laptop CPU: one reply took up to 9 minutes, the Amharic was unusable (it mixed in Spanish and Korean), and it even flagged "strangulation" for a push against a wall. Showing a survivor garbled text or false warning signs would do harm, so offline Ehit uses the guided interview: predictable, instant, and grounded only in her own words. The header shows "ከመስመር ውጭ ሁነታ" (offline mode) when that happens. For the demo, set `AI_MODE=offline` to rehearse the no-internet backup.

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
| **Privacy shield**: phone numbers, emails, links, handles and IDs are removed locally *before* the AI sees anything; she can tap to see exactly what the AI saw; her report gets the real details back locally | ✅ | `privacy.py`, `Ehit.tsx` |
| **Explainable risk signals**: 12 warning signs of serious harm (adapted from Campbell's Danger Assessment), each backed by a quote of her own words; keyword floor + AI, signals can be added but never removed; severe → case flagged urgent; she chooses whether they go with her report | ✅ | `risk.py`, `Ehit.tsx`, `ReportView.tsx` |
| **Personal AI safety plan**: built from her conversation (children, phone checking, strangulation, workplace…), never suggests steps that could provoke or be discovered; offline template | ✅ | `ehit.py` `safety_plan`, `Help.tsx` |
| **Afaan Oromoo + Tigrinya** in Ehit chat and report drafting (AI), offline replies and danger keywords (best effort) | ✅ | `ehit.py`, `safety.py`, `risk.py` |
| **USSD channel**: Ehit on any feature phone over 2G, neutral "health info" first screen, nothing saved on the phone; standard gateway protocol (CON/END) | ✅ | `routers/ussd.py`, demo at `/phone` |
| Real helplines: National GBV Helpline **7711** (toll-free), **EWLA** free legal aid | ✅ | `data/services.json` |
| **4-language app**: language picker (አማርኛ · Afaan Oromoo · ትግርኛ · English); survivor journey translated, Ehit follows her chosen language | ✅ | `lib/i18n.ts`, `AppShell.tsx` |
| **Natural local voices** for Amharic, Oromoo, Tigrinya read-aloud (Meta MMS, runs on our server, free, offline after download); better speech recognition (most confident alternative, keeps typed text) | ✅ | `tts.py`, `lib/speech.ts` |
| **Careful report registration**: when / where / who / witnesses / injuries / wishes extracted from her own words offline; "last night" becomes a real date in the **Ethiopian and Gregorian calendars**; urgent notice and abuse types on the report | ✅ | `extract.py`, `ReportView.tsx` |

| **Silent SOS**: up to 3 trusted people get an SMS with her location from a code word in the Ehit chat (Ehit just answers "Okay, noted."), 3 taps on the NÜLIANG title, or her SOS number + `=` on the disguised calculator (works after Quick Exit). Set up in advance with explicit consent; circle encrypted, found by HMAC(code word + PIN); location only if allowed during setup, so no pop-up in an emergency | ✅ | `routers/safety.py`, `sms.py`, `Safety.tsx`, `lib/sos.ts` |
| **Check-in timer**: "alert my people if I don't tap I'm safe within 1 hour"; the server sends it even if her phone is off or taken | ✅ | `routers/safety.py` (watcher thread), `Safety.tsx` |
| **Evidence pack (PDF)** for a lawyer or court: her report, warning signs with her quotes, evidence timeline, **injury timeline** (day 0, day 3...), photos without GPS/device data, SHA-256 per item and a manifest fingerprint | ✅ | `pack.py`, `Evidence.tsx`, worker dashboard |
| **Case-worker dashboard** at `/worker`: only cases she shared, most urgent first, warning signs with her words, evidence with verify, "Call her safely" (safe times, voicemail/SMS rules, cover story before the number is shown), status updates written into her tamper-evident history, Silent SOS alerts | ✅ | `routers/worker.py`, `Worker.tsx` |

### Demo pages
- `/worker`: case-worker dashboard (passcode `demo-worker-2026` unless `WORKER_PASSCODE` is set)
- `/sms`: the trusted person's phone, showing Silent SOS texts while no SMS provider is configured
- `/phone`: Ehit over USSD on a feature phone

**Slides/designs only (roadmap):** Telegram bot, workplace HR dashboard, on-device intimate-image hashing (PDQ/StopNCII), Afaan Oromoo and Tigrinya.

## Architecture

```
Browser (Next.js 16, Tailwind, Noto Sans Ethiopic)          all state in memory only
   │  /api/*  (proxied by Next.js - one origin, no CORS)
   ▼
FastAPI  ── ehit.py ──── privacy.py (PII removed before the AI, restored locally)
   │        ├─ safety.py (keyword floor, every message)
   │        ├─ risk.py (explainable warning signs, quotes as evidence)
   │        └─ rag.py (char n-gram TF-IDF over data/library/*.md)
   │     ── evidence_ai.py (Claude vision) ── vault.py (Fernet + SHA-256)
   │     ── routing.py / economic.py
   │     ── routers/ussd.py (feature phones via USSD gateway)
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
3. **Native speakers must review the Afaan Oromoo and Tigrinya** offline replies and keywords in `ehit.py`, `interview.py` (guided-interview questions), `safety.py`, `risk.py`, and the new Amharic follow-ups and safety-plan steps.
4. **7711 and EWLA** numbers come from the hackathon site; call to confirm their hours before the demo.
5. **Services and opportunities are sample data** (marked "(ናሙና)" / "sample" and flagged `verified: false`). Only 991 (police) and 907 (ambulance) are real numbers. Replace them with verified partner data.
6. Voice input uses the browser's Web Speech API (`am-ET`). Use **Chrome** on the demo phone and test the mic on the venue Wi-Fi. If it fails, type instead.
7. Record a backup video of the full flow.

## Demo script ("Meet Tigist")

1. Calculator → `2026 =` → NÜLIANG opens.
2. Ehit: *ባለቤቴ ይመታኛል፣ ስልኬን ሁሌ ይፈትሻል። ቁጥሬ 0911 234 567 ነው።* → kind reply. Tap "Hidden from the AI" under her message → the AI only saw `[PHONE_1]`.
3. *ትናንት ማታ አንገቴን አንቆ ልገድልሽ አለኝ* → red safety banner (991 · 7711), and "Safety signs Ehit noticed" turns **severe**: each sign quotes her words.
4. Help → "Make my personal safety plan" → a plan built from her story (code word, documents, phone safety, see a health worker after choking).
5. Evidence: upload a Telegram screenshot → text read, labelled "threat"/"blackmail", SHA-256 fingerprint → "verify unchanged".
6. "ሪፖርቴን አዘጋጂልኝ" → edit (her real phone number is back, restored locally) → she chooses whether the safety signs go with it → choose path → PIN → case number, flagged urgent + matched services (7711, EWLA).
7. Languages: new chat in Afaan Oromoo (*Abbaan manaa koo na rukuta, garuu poolisii sodaadha*) → Ehit answers in Oromoo.
8. Feature phone: open http://localhost:3000/phone → Call, Call, `1`, `1`, type → same Ehit over USSD, no internet, nothing saved on the phone.
9. Rebuild: "ልብስ እሰፋለሁ" → CV in Amharic + English → tailoring training, job and cooperative.
10. Shake the phone (or press ✕ / Esc) → it's a calculator again.
