# PasarKira Delivery Gate: Code-Level Evidence (pre-deploy)

Date: 25 Nov 2026 (session run before 1 Dec commit window)
Mode: antislop during. Deploy, real-data, and click-through evidence lands in
`docs/gate-2026-12-06.md` on Day 6 per the plan.

## Hard Gate (BP §8)

- R-02 em dashes: PASS. `grep -rn "—" src/ scripts/` returns nothing.
- R-03 mobile: DEFERRED to deploy day. No fixed widths, no 100vh sections,
  max-w-md container, fluid px-4 padding, `min-h-[48px]` on every control
  (taller than the 44px floor). Zero-horizontal-scroll and 375x812 check
  requires the live app.
- R-17 fake stats: PASS. No numbers in UI copy; every RM value comes from the
  compare/report API or baselines. `[EXAMPLE]` placeholders appear only in
  blueprint wireframes, not in shipped UI.
- R-18 testimonials: PASS. No testimonials section exists.
- R-23/R-38 fabricated assets: PASS. No logo file, no avatars, no invented
  people. Product name renders as text.
- R-24 dead nav: PASS. Nav is 3 in-app routes that exist: `/`, `/update`,
  `/admin`. WhatsApp button links to wa.me. No ghost links.
- R-25 contrast: PASS, computed with contrast-check.py (all 9 pairings):
  white on emerald 7.13:1; ink on paper 15.37:1; muted on card 8.15:1;
  white on terracotta 5.18:1; fair/high/spike on card 5.02/5.02/6.47:1;
  terracotta on tint 4.88:1; emerald on paper 6.59:1.
- R-26 dead controls: PASS by code inspection. Every button posts to
  /api/report, /api/flag, /api/admin, or reloads; links have real hrefs.
  Click-through on the live URL is the deploy-day step.
- R-27 states: PASS. Screen 1: loading, empty, error with retry. Screen 2:
  loading, error, needs_check warning, scan fallback. Admin: locked, loading,
  empty queue, error with retry.
- R-28 FAQ: PASS. No FAQ section exists.
- R-32 keyboard: PASS by structure. No `outline: none` anywhere;
  `:focus-visible` outline 2px emerald + 3px offset in the base layer; all
  actions are native `<button>`, navigation native `<a>`. Tab-through is a
  deploy-day manual check.
- R-33 patch scripts: PASS. All features in source; no CSS patchers.
- R-34 themes: N/A. Light mode fixed by design decision (BP §7: shoppers in
  bright sunlight), documented reason.
- R-35 run + click-through: PARTIAL. `npx next build` clean, 107/107 tests
  pass, all 5 API routes registered. Live click-through pending deploy.
- R-36 fabricated claims: PASS. No compliance/performance claims anywhere.
- R-37 direction: PASS. Dials declared (ENERGY 1 / RHYTHM 2 / MOTION 1) from
  BP §7 Design Read; light-only is the documented R-21 decision.
- R-38 realistic fabrication: PASS. No filler data; fields empty or labeled.
- R-39 semantics: PASS. `cursor: pointer` base layer; native elements
  everywhere; `aria-label` on icon-only and +/- buttons; visible `<label>`
  on every field (selects and PIN input); `prefers-reduced-motion` respected;
  `aria-live="polite"` on totals, stepper output, verdict region (4 uses);
  `<html lang>` set (ms default, swapped by toggle); unique title; landmarks
  header/main/footer; one h1 per page; viewport allows zoom.
- R-40 performance: PASS. No `<img>` elements at all (no hero image; the app
  is data UI); no third-party scripts in head; no metrics claimed.

## Purpose-Gate

- R-01 gradients: PASS. No gradients; flat paper/emerald/terracotta.
- R-04 icons: PASS. No icon glyphs used; text labels do the work.
- R-09 badges: PASS. Badges carry real state only (Live/KPDN
  Baseline/Estimated, Fair/High/Spike with pct), never decoration.
- R-10 glass: PASS. No backdrop-filter anywhere.
- R-12 shadows: PASS. No shadows; 1px borders separate surfaces.
- R-13 glow: PASS. No glow.
- R-14 cards: PASS. Market ranking cards vary by rank (winner bordered
  emerald); basket rows and item rows are lists, not uniform icon cards.
- R-19 motion: PASS. MOTION 1: hover/active states only, no loops, no
  scroll animation; reduced-motion respected anyway.
- R-22 illustrations: PASS. None used.

## Liveliness

- Dials declared: ENERGY 1 / RHYTHM 2 / MOTION 1. Design Read recorded in
  BP §7 and honored: warm paper canvas, emerald primary, single terracotta
  accent (Spotlight callout + Update CTA + Snap label), tabular-numeral RM
  columns as the identity motif.
- One focal point per screen: basket total ranking (Screen 1), RM readout
  (Screen 2), queue cards (Screen 3).
- One deliberate accent: terracotta, 3 uses, all documented above.

## Craftsmanship

- C-1: every token and copy decision traces to BP §7's written reasons.
- C-2: all controls wired (tests assert the handlers).
- C-3: sections are basket, ranking, update, admin queue; no template filler.
- C-4: states, keyboard, contrast covered above; mobile check on deploy day.
- C-5: no claims beyond what OpenDOSM and live reports provide.

## Open items (deploy day, 1-6 Dec)

1. Apply schema.sql in Supabase, run the seed with real OpenDOSM CSVs.
2. Replace `od-*` item codes with real lookup_item codes.
3. Verify ilmu-vision endpoint shape with a real key.
4. 375x812 manual check, keyboard tab-through, full click-through recording.
5. git init and first commit on 1 Dec.
