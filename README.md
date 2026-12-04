# PasarKira

Full-basket wet market comparator for Malaysian families. Built for the ILMUcode Jom Bina hackathon (Nov-Dec 2026).

**Live:** https://pasarkira.vercel.app

## What it does

Parents shopping weekly don't compare one item at a time. PasarKira totals a **whole basket** (6 to 30 staples) across 3 nearby markets in one screen, flags price spikes against official KPDN OpenDOSM district medians, and shows exactly how much a neighborhood wet market beats the hypermarket.

- **Basket comparison:** pick staples, see the RM total ranked across markets, per item, with source badges (Live, KPDN Baseline, Estimated)
- **Price-Spike Shield:** every price is labeled Fair (<= +9%), High (+10-24%) or Spike (+25%) versus the OpenDOSM district median, always with words, never color alone
- **Local Trader Spotlight:** a banner with exact RM savings whenever a wet market beats the mart on your basket
- **Item icons:** every staple has a matching flat vector icon, with category fallbacks
- **Live price updates at the stall:** 1-tap "Still same price" confirm, or an RM stepper; a sanity guardrail rejects garbage prices (<= 0 or > 3x median) into a moderation queue
- **Crowd flags:** two independent wrong-price flags auto-revert a bad report to baseline
- **Map (v2):** Google-Maps-style full-bleed Leaflet/OSM map with search, category filters, near-me location, and teardrop pins (emerald: wet market, terracotta: mart, amber: pending user addition)
- **User-added markets (v2):** shoppers add stalls with a map pin; duplicates within 50 m are blocked; new markets show publicly as "New / pending review"
- **Snap (v2):** camera capture of a price tag, optional AI read via api.ilmu.ai with a mandatory user confirm step, manual entry always available as fallback
- **BM/EN:** full bilingual interface, no login required, basket saved on the phone (localStorage)

## Screens

| Route | Purpose |
|---|---|
| `/` | Landing: hero, market list, CTAs |
| `/compare` | Basket builder + 3-market comparison, Spotlight, WhatsApp share |
| `/map` | Interactive map with search, filters, near-me, bottom sheet results |
| `/market/[id]` | Market detail |
| `/market/new` | Add your market with pin + duplicate check |
| `/snap` | Camera price capture with AI confirm |
| `/update` | At-stall 1-tap confirm and RM stepper |
| `/me` | Local profile (saved basket, contributions) |
| `/admin` | PIN-protected moderation queue for flagged and held prices |

## Tech stack

- **Next.js 15** (App Router, TypeScript, Tailwind CSS), deployed on **Vercel**
- **Supabase** (PostgreSQL) with 6 tables: markets, items, baseline_prices, price_reports, price_flags, photos
- **Leaflet + OpenStreetMap** tiles (free, no API key) for the map
- **Vitest + Testing Library**: 128 tests, TDD throughout
- Data seeded from **data.gov.my OpenDOSM** (KPDN official price datasets)
- Optional **api.ilmu.ai** vision for price-tag reading, with graceful manual fallback

## Pricing model (deterministic)

Effective price per item per market, in priority order:

1. Newest `live` crowd report aged <= 7 days (badge: Live, Xh ago)
2. Market baseline from OpenDOSM (badge: KPDN Baseline)
3. District median gap fill (badge: Estimated), so missing items never skew totals

Spike Shield: `pct = (effective - district_median) / district_median x 100`, rounded; Fair <= 9, High 10-24, Spike >= 25.
Guardrail: reports outside `0 < price <= 3x district median` are held as `needs_check` for admin review, never published live.

## Running locally

```bash
git clone https://github.com/thaqifzlfth123-spec/pasarkira.git
cd pasarkira
npm install
```

Create `.env.local`:

```
SUPABASE_URL=<your supabase project url>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
NEXT_PUBLIC_SUPABASE_URL=<same supabase project url, for Google sign-in>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase anon public key, for Google sign-in>
ADMIN_PIN=<any 4+ digit pin>
ILMU_API_KEY=<optional, for AI price tag reading>
```

Database setup: run `supabase/schema.sql`, `supabase/migration-v2-phase-a.sql`, and `supabase/migration-v4-google-auth.sql` in the Supabase SQL editor. To enable real Google sign-in, turn on the Google provider in Supabase Dashboard (`Authentication -> Providers -> Google`) and add `http://localhost:3000/auth/callback` (plus your production `/auth/callback` URL) under `Authentication -> URL Configuration -> Redirect URLs`. Seed markets and staples from OpenDOSM CSVs:

```bash
npx tsx scripts/gen-catalog-json.ts
node scripts/seed-opendosm.mjs --premises premises.csv --prices prices.csv --markets CODE1,CODE2,CODE3 --dry-run
```

Then:

```bash
npm run dev      # http://localhost:3000
npm test         # 128 tests
npm run build    # production build
```

## Repository layout

```
src/
  app/            pages (compare, map, snap, market, update, admin, me)
    api/          compare, report, flag, markets, meta, scan-price, admin
  components/     BasketPicker, MarketsMap, BottomNav, RmStepper, ...
  lib/            pricing, geo, catalog, i18n (BM/EN), db, market-search
scripts/          OpenDOSM seed pipeline
supabase/         schema.sql + v2 migration
```

## Team

- **Lead / Fullstack:** thaqifzlfth123 (repo, Supabase, Vercel, API routes)
- Collaborators: asyraaf20060120@gmail.com, mysha.khairunnadim@gmail.com, ahmadsyahmi.sabri@gmail.com

## Data sources and honesty

All baseline prices trace to KPDN OpenDOSM (data.gov.my) or live crowd reports. The current seed values are OpenDOSM-style demo data pending the real CSV load. No fake statistics, testimonials, or claims anywhere in the UI (antislop delivery gate enforced: WCAG AA contrast, 48px tap targets, keyboard navigable, empty/loading/error states on every data view).
