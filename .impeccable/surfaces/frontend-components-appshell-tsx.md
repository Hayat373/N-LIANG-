---
version: 1
slug: "frontend-components-appshell-tsx"
primary_target: "frontend/components/AppShell.tsx"
related_targets: ["frontend/components/Home.tsx","frontend/components/Ehit.tsx"]
---

# NÜLIANG app shell (all screens)

Scope: every screen of the survivor app behind the calculator (Home, Ehit, Evidence, Help, Report, Track, Rebuild). Mode: Operate.
Audience: survivor on a small Android phone, in private; judges on a projector and a phone.
Constraints: purple stays; every feature keeps working; calculator, quick exit and no-trace behaviour untouched in function.
Memorable moment: Ehit's breathing orb, and the case number arriving after a report.

## Direction contract

THESIS: A calm support app executed at Flo / Headspace craft. It refuses the cream-and-serif "heritage" look and the cold security-app look; warmth comes from space, softness and motion, not ornament.
OWN-WORLD: White ground, lavender wash (#f3effa) for hero and selected surfaces, brand purple (#6d4bb3) for primary actions and active states, ink #1f1a2e, muted #6b6480; sage for success, soft red only for exit and danger. Rounded 20-24px tiles with soft offset shadows, lucide icons in tinted rounded squares, Menbere display, Noto Sans Ethiopic body.
STORY: She sees one warm invitation to talk to Ehit, understands every other tool from a labelled tile, and can always see the exit.
FIRST VIEWPORT: White header (purple wordmark, EN toggle, soft-red exit pill); greeting heading; lavender card with the breathing Ehit orb and the primary "talk to Ehit" button; 2x2 tiles for report, evidence, help, track; rebuild banner; white tab bar with purple active tab.
FORM: category standard (canon), chosen by the user; quality bar Flo / Clue and Headspace / Calm. seed: 51db0cf55fc74cca
SIGNATURE: Ehit's orb breathes when idle, ripples while listening, shimmers while thinking. Motion grammar: exponential ease-out, 140-340ms, one staggered entrance per screen, springs for press and the tab indicator.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
