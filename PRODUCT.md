# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Women in Ethiopia who have experienced gender-based violence (domestic violence, threats, sexual harassment at work, image-based blackmail). Many read Amharic first, some have limited literacy, and many use a phone that the abuser may check. She opens the app in private, briefly, often frightened, and may need to hide it in a second.

Secondary audience for this build: hackathon judges at the Biruh-Enat Women's Tech Innovation Hackathon (Saturday 5 Dec 2026, Capstone ALX Tech Hub). They see it on a projected laptop during the pitch and then on a real Android phone in Chrome.

## Product Purpose

Help a survivor move from "something happened" to "I am safer and have options": talk to Ehit (እህት, "sister"), an AI companion, by voice or text; keep evidence safely; turn the conversation into a report she approves; reach the right service; and build a CV toward financial independence. Success is that she acts on her own terms, and that nothing on the phone gives her away.

## Positioning

A disguised, Amharic-first companion that does the paperwork with her: the conversation becomes a draft report, a photo becomes a fingerprinted (SHA-256) and encrypted piece of evidence, and her own words become a bilingual CV. Consent is enforced by the system, not promised.

## Operating Context

- Opens as a working calculator; typing the code (default 2026) then = reveals the app.
- Quick exit (button, Esc, or shaking the phone) returns to the calculator instantly and wipes the chat.
- No history is stored in the browser; the tab title is always "Calculator".
- Works offline with rule-based fallbacks when the internet or API key is unavailable; the header shows offline mode.
- Flows: Home, Ehit chat, Evidence vault, Help (services + safety plan), Report, Track case, Rebuild (skills interview to CV to opportunities).

## Capabilities and Constraints

- Next.js 16 frontend, FastAPI backend, Claude for Ehit with an offline fallback for every AI feature.
- Amharic and English for every string (frontend/lib/i18n.ts); Amharic uses feminine second-person forms.
- Police report and HR complaint require explicit consent; danger keywords can only raise, never lower, the danger level.
- Services and opportunities are sample data marked "(ናሙና)" / "sample"; only 991 (police) and 907 (ambulance) are real numbers.
- Legal summaries are drafts that still need lawyer review; Amharic copy still needs native-speaker review.

## Brand Commitments

- Name: NÜLIANG.
- Purple stays as a brand colour: it is the GBV-awareness colour (user-confirmed, 3 Dec 2026).
- No logo or brand sheet exists. The user approved redesigning every screen as long as every feature still works.
- Visual direction (chosen 3 Dec 2026): the category standard for calm support apps, played straight at full craft. Quality bar: Flo / Clue and Headspace / Calm.

## Evidence on Hand

- Working end-to-end flows and demo script in README.md ("Meet Tigist").
- No real testimonials, partner organisations, user numbers or impact statistics: none may be invented.

## Product Principles

1. Safety before features: hiding the app and leaving fast always win over any other interaction.
2. She decides: nothing is sent, shared or reported without her explicit choice.
3. Amharic first, plain words, voice where reading is hard.
4. Leave no trace on the device.
5. Work without the internet.

## Accessibility & Inclusion

Amharic (Ge'ez script) must render at comfortable sizes for low-literacy readers; every action has a text label, not only an icon. Voice input and read-aloud support users who cannot read or type easily. Respect reduced-motion. Touch targets at least 44px for one-handed use on a small Android phone.
