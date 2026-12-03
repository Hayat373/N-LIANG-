---
name: NÜLIANG
description: A calm, Amharic-first support companion behind a calculator; white ground, lavender wash, one purple for action.
colors:
  paper: "#ffffff"
  paper-2: "#f7f5fb"
  line: "#ece8f3"
  ink: "#1f1a2e"
  ink-2: "#4a4460"
  ink-3: "#6b6480"
  plum: "#6d4bb3"
  plum-2: "#5a3a9c"
  plum-soft: "#f3effa"
  lilac: "#e6ddf7"
  sage: "#2a7552"
  sage-soft: "#e7f4ed"
  clay: "#b4532a"
  clay-soft: "#fdf0e7"
  danger: "#c0352b"
  danger-soft: "#fdeeec"
typography:
  wordmark:
    fontFamily: "Menbere, Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    letterSpacing: "0.02em"
  display:
    fontFamily: "Menbere, Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "1.7rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Menbere, Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "1.45rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Menbere, Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.75
  label:
    fontFamily: "Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  caption:
    fontFamily: "Noto Sans Ethiopic, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "12px"
  lg: "16px"
  bubble: "1.4rem"
  card: "1.5rem"
  hero: "1.75rem"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
components:
  button-primary:
    backgroundColor: "{colors.plum}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.plum-2}"
  button-soft:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.plum}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "48px"
  button-soft-hover:
    backgroundColor: "{colors.lilac}"
  button-ghost:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.paper-2}"
  button-sage:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "48px"
  exit-pill:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    rounded: "{rounded.full}"
    padding: "0 14px"
    height: "44px"
  input:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "12px 14px"
  input-focus:
    backgroundColor: "{colors.paper}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  hero-card:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hero}"
    padding: "20px"
  icon-tile:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.plum}"
    rounded: "{rounded.lg}"
    size: "44px"
  chip-suggestion:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.plum}"
    rounded: "{rounded.full}"
    padding: "0 14px"
    height: "40px"
  pill-status:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  bubble-mine:
    backgroundColor: "{colors.plum}"
    textColor: "{colors.paper}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px"
  bubble-ehit:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px"
  nav-indicator:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.plum}"
    rounded: "{rounded.full}"
    width: "56px"
    height: "32px"
---

# Design System: NÜLIANG

## Overview

**Creative North Star: "The Quiet Room"**

NÜLIANG is a calm support app played straight at Flo / Clue and Headspace / Calm craft: the category standard (canon), chosen by the user, seed:51db0cf55fc74cca. It replaces an earlier cream-and-serif "heritage" look and refuses the cold security-app look. Warmth comes from space, softness and motion, never from ornament: a white ground, a lavender wash on the surfaces that lead or are selected, one brand purple (the GBV-awareness colour, a brand commitment) for action and selection, and soft offset shadows that make tiles feel like they rest on the page.

The app is a single phone column (max 28rem) with a frosted white header and a frosted white tab bar. Every screen enters once with a short staggered rise; Ehit's breathing orb is the only thing that moves on its own. Density is low and touch-first: 44-48px targets, labelled tiles, Amharic set at a generous 1.75 line height. The quick exit is always visible and is the one element that never animates.

Exempt from this system: the disguised calculator (`Calculator.tsx`) is intentionally stock-looking and must keep looking like an ordinary phone calculator; its dark theme colour (`#111827` in the viewport metadata) belongs to the disguise, not to this palette.

**Key Characteristics:**
- White ground, lavender wash for the hero and selected states, purple only for primary action and active state.
- Soft, generously rounded tiles (24px) with a two-layer purple-tinted shadow.
- Rounded Ethiopic display face (Menbere) over Noto Sans Ethiopic body, Amharic first.
- Lucide line icons sitting in tinted rounded squares, always paired with a text label.
- One signature motion (Ehit's orb); everything else is exponential ease-out, 140-340ms, springs only under the finger.

## Colors

A cool lavender-white neutral family, one confident purple, and three semantic accents (sage, clay, red) that each own a single meaning.

### Primary
- **Awareness Purple** (plum): primary buttons, the send button, the user's chat bubbles, the active tab icon and label, the wordmark, focus rings and input carets. The brand colour; it marks "act here" and "you are here".
- **Deep Purple** (plum-2): hover and pressed state of primary buttons; icon colour on the lilac "track case" tile.

### Secondary
- **Lavender Wash** (plum-soft): the Home hero card, soft buttons, suggestion chips, the tab indicator pill, the selected report-path wash.
- **Lilac** (lilac): the hero's decorative disc and ring, soft-button hover, chip borders, text selection.

### Tertiary
- **Sage** (sage, on sage-soft): safe and done. Submission success, "no police" pills, the vault tile, the Rebuild banner and its CV build button.
- **Clay** (clay, on clay-soft): information that needs a second look. Offline dot, legal-source icons, "why suggested" reason blocks, sample-data notes, the help tile, consent checkboxes.
- **Signal Red** (danger, on danger-soft): exit and danger only. The quick-exit pill, the 991 emergency link, the high-danger alert, the listening mic.

### Neutral
- **Paper** (paper): the app ground and every card.
- **Mist** (paper-2): input fields, Ehit's bubbles, quiet info panels, ghost-button hover.
- **Hairline** (line): 1px borders on cards, inputs, header and tab bar.
- **Ink** (ink): headings and primary text.
- **Slate Ink** (ink-2): secondary text and lead lines.
- **Muted Ink** (ink-3): captions, inactive tab labels, placeholders, hashes.

### Named Rules
**The One Purple Rule.** Purple means action or selection. A screen has one solid-purple call to action; everything else purple is a tint (plum-soft, lilac).

**The One Meaning Rule.** Sage means safe or done, clay means look again, red means exit or danger. Never use an accent for decoration or to make a tile "pop".

## Typography

**Display Font:** Menbere (with Noto Sans Ethiopic, system-ui)
**Body Font:** Noto Sans Ethiopic (with system-ui)

**Character:** A rounded Ethiopic sans for headings, so the Latin wordmark and Amharic headings share one soft voice, over a sturdy, highly legible Ethiopic sans for reading. Display text carries a slight negative tracking (-0.01em) and balanced wrapping.

### Hierarchy
- **Wordmark** (700, 21px, +0.02em): "NÜLIANG" in the header, purple. Only place display weight 700 appears.
- **Display** (600, 1.7rem, tight): one page title per screen (`Title`).
- **Headline** (600, 1.45rem, 1.35): the Home hero greeting.
- **Title** (600, 1.125rem): section headings, Ehit's name, alert titles; card titles run 15-17px semibold.
- **Body** (400, 15-16px, 1.75 for Amharic): chat bubbles, form text; inputs are fixed at 16px so mobile browsers do not zoom.
- **Label** (600, 14px): buttons, field labels, pills (12px).
- **Caption** (400, 12-13px): tile subtitles, metadata, tab labels (12px).

### Named Rules
**The Ge'ez Breathing Rule.** Anything set in Amharic gets line-height 1.75; never tighten body text below that for `:lang(am)`.

**The Label Everything Rule.** Every icon that triggers an action ships with a visible text label (the only exceptions are mic and send inside the composer, which carry aria-labels).

## Layout

A single centered phone column (`max-width: 28rem`) on a faint lavender backdrop, with a soft purple glow at its edges on wider screens. The header is sticky and the tab bar fixed; both are white at 85-90% opacity with a strong backdrop blur and a hairline border. Screens use 20px side and top padding and a 20px vertical rhythm between blocks; cards pad 16px, the Home hero 20px; tile grids use 12px gaps. Home lays out as hero card, 2x2 tile grid (min tile height 7.5rem), Rebuild banner, quiet privacy panel, then the emergency call link. Touch targets are 44px minimum (header controls), 48px for buttons, 56px for tab-bar items. Below 380px the "forget chat" label collapses to its icon. Print hides header and nav.

## Elevation & Depth

Hybrid: tonal layering does most of the work (white cards on white, separated by a hairline and a lavender-tinted soft shadow), and lift is a response to hover. Shadows are always tinted with the brand purple, never neutral grey, and offset downward with a negative spread so they read as a soft pool under the object rather than an outline.

### Shadow Vocabulary
- **Card rest** (`0 1px 2px rgb(31 26 46 / 0.04), 0 8px 24px -12px rgb(76 50 140 / 0.18)`): every card and tile at rest; also the idle mic button.
- **Card lift** (`0 2px 4px rgb(31 26 46 / 0.04), 0 18px 40px -16px rgb(76 50 140 / 0.32)`): tile hover.
- **Action glow** (`0 8px 18px -8px rgb(109 75 179 / 0.7)`): under solid purple buttons; the red equivalent under danger buttons.
- **Shell halo** (`0 0 80px -24px rgb(76 50 140 / 0.35)`): around the app column on desktop.

### Named Rules
**The Tinted Shadow Rule.** Shadows carry purple (rgb 76 50 140) and a negative spread. No grey drop shadows, no hard offsets.

## Shapes

Soft and pebble-like. Cards and tiles use a 24px radius, the Home hero 28px; buttons, inputs and icon squares 16px; small icon squares and reason blocks 12px. Pills, chips, the tab indicator, the composer and header controls are fully round. Chat bubbles are 1.4rem with one 6px "tail" corner on the speaker's side. The Home hero clips two large decorative circles (lilac and translucent white) behind its content; that is the only decorative geometry in the system.

## Components

### Buttons
Tactile and soft: they press down slightly on a spring (scale 0.97) and change colour on a 200ms transition.
- **Shape:** gently rounded (16px), min height 48px, semibold label with an optional 16px lucide icon.
- **Primary:** purple on white text with the action glow; hover deepens to plum-2.
- **Soft:** lavender wash with purple text; hover to lilac. Secondary actions such as "draft report".
- **Ghost:** white with a hairline border and slate text; hover to mist.
- **Sage:** solid sage for "build my CV" style completion actions.
- **Danger:** solid red with a red glow; only for calling 991 or confirming danger.
- **Disabled:** 45% opacity, not-allowed cursor.

### Chips
- **Suggestion chips** (Ehit replies): fully round, 40px tall, lavender wash, lilac border, purple semibold text; stagger in 60ms apart.
- **Status pills:** fully round, 12px semibold, tinted background with its own accent text (neutral, plum, sage, clay, danger).

### Cards / Containers
- **Corner Style:** 24px (hero 28px).
- **Background:** white; quiet panels use mist; semantic panels use the soft tint of their accent.
- **Shadow Strategy:** card rest, card lift on hover (see Elevation).
- **Border:** 1px hairline.
- **Internal Padding:** 16px (hero 20px).
- **Home tiles:** white card with a 44px tinted icon square top-left, label and caption bottom-left.

### Inputs / Fields
- **Style:** mist background, hairline border, 16px radius, 16px text, 12px x 14px padding.
- **Focus:** border turns purple, background turns white, a 4px purple ring at 10% opacity. Global keyboard focus is a 2px purple outline, 2px offset.
- **Codes:** PINs and case numbers use a monospaced face with wide tracking.
- **Composer:** a fully round mist bar holding a white 44px mic button, the input, and a purple 44px send button; the bar whitens with a purple-tinted border on focus.

### Navigation
- **Header:** frosted white, purple wordmark left, language toggle (ghost, fully round, 44px) and the soft-red quick-exit pill right. The exit pill turns solid red when pressed and never animates.
- **Tab bar:** five destinations, frosted white. Each item is a 21px lucide icon over a 12px label. Active: purple icon (stroke 2.3), semibold purple label, and a lavender pill (56 x 32px) that slides between tabs on a spring. Inactive: muted ink, stroke 1.8.

### Ehit's Orb (signature)
A round lavender-to-purple radial gradient (white highlight at upper left, through #e2d6f8 and #a585de to plum) with a soft purple drop shadow and an inner shade. Idle, it breathes (scale 1 to 1.06, 4.5s ease-in-out loop). Listening, two purple rings ripple outward (1.6s, staggered 0.8s). Thinking, it contracts quickly (0.93, 1.1s) under a rotating white conic shimmer (1.3s). Sizes: 64px in the Home hero, 44px in the Ehit header, 28px as Ehit's chat avatar. Reduced motion freezes it.

### Case number reveal
After a report, a sage success panel draws a check mark and spells the case number in individual white monospace character cells (40px tall, 6px radius, a hairline shadow), with listen and copy ghost buttons beneath.

### Motion
Entrances ease out on `cubic-bezier(0.22, 1, 0.36, 1)`; exits are quicker on `cubic-bezier(0.4, 0, 1, 1)`. Durations: 140ms micro, 240ms UI, 340ms screen entrance, 160ms exit. Each screen rises 10px and fades in, then its blocks rise 8px with a 50ms stagger: one staggered entrance per screen. Springs (stiffness 520 / damping 32 for press, 420 / 36 for indicators) are only for things under the finger. Reduced motion collapses all durations.

## Do's and Don'ts

### Do:
- **Do** keep one solid-purple action per screen and tint everything else purple (plum-soft, lilac).
- **Do** put lucide icons in 44px tinted rounded squares (16px radius) and pair every action icon with a text label.
- **Do** use the 24px card radius, hairline border and purple-tinted card shadow for every tile and card.
- **Do** set Amharic at line-height 1.75 and inputs at 16px.
- **Do** keep the quick-exit pill visible in the header on every screen, and never animate it.
- **Do** move with exponential ease-out at 140-340ms, one staggered entrance per screen, springs only for press and indicators.

### Don't:
- **Don't** bring back the cream ground, serif display or "heritage" ornament this system replaced.
- **Don't** drift into a cold security-app look: no dark UI, no neutral grey shadows, no hard edges.
- **Don't** use sage, clay or red for anything but safe/done, look-again, and exit/danger respectively.
- **Don't** add a second self-moving element; Ehit's orb is the only ambient motion.
- **Don't** restyle the disguised calculator to match this system; it must stay stock.
