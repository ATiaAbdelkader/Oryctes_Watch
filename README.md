# OryctesWatch – Oued Souf

A research and surveillance platform for the geospatial distribution and ecological
risk assessment of *Oryctes agamemnon* subsp. *arabicus* in date-palm groves of
Oued Souf, Algeria.

> **Research repository.** This project supports an ongoing PhD research
> programme at the University of El Oued. It is not yet a public product, and
> farm-level data collected with it must never be committed to this repository.

## Vision

> "Every field observation should become structured scientific evidence, and
> every scientific result should help improve surveillance decisions."

OryctesWatch connects field data collection, evidence verification, scientific
data management, GIS visualisation, ecological risk analysis and practical
surveillance recommendations. It is a working surveillance platform, not a
static dashboard.

## Status

- **Prototype: built and tested.** A working Muse Space prototype
  (`orycteswatch-oued-souf`) implements the full workflow: dashboard calculated
  from real records, GIS map (58 wilaya borders from OCHA/HDX, 22 El Oued
  commune polygons with a 2012–2024 year slider, literature points, 12
  date/palm markets, surveillance-priority tiers), farm registry, mobile field
  surveys, evidence verification, literature evidence and dispersal module,
  risk/spatial analysis, recommendations, CSV/GeoJSON exports, and an
  English/French/Arabic interface with RTL support. The prototype starts with
  an empty field database by design.
- **Production app: scaffold + borders live; backend code ready, activation
  pending.** Next.js App Router + React + TypeScript + Tailwind + Leaflet,
  with all modules, EN/FR/AR + RTL, evidence-rule enforcement and tests,
  deployed on Vercel. The Supabase backend batch is implemented —
  PostgreSQL + PostGIS + Auth (email/password + magic link) + private photo
  storage + Row Level Security (`supabase/migrations/`,
  `docs/SUPABASE-SETUP.md`) — but no Supabase project is connected yet, so
  the live app runs in clearly-labelled **local demo mode** (browser
  localStorage, role-switcher preview) until the two public env vars in
  `.env.example` are set in Vercel. It then switches to real login
  automatically; invite-only accounts, no guest sign-in, no self-claimed
  admin, public visitors get aggregate counts only. The GIS map now includes sourced wilaya borders (58)
  and El Oued commune polygons (22) with a 2012–2024 literature-status year
  slider (OCHA COD-AB via HDX, CC BY-IGO — see
  [docs/BOUNDARIES.md](docs/BOUNDARIES.md)); borders are orientation only,
  never evidence of presence or absence. The prototype's workflow and scientific safeguards are
  the specification; its code was not copied here.

## Modules

| Module | Purpose |
|---|---|
| Research dashboard | Indicators calculated only from entered records; honest empty states |
| Interactive GIS map | Wilaya/commune borders, farm and literature layers, markets, priority tiers, filters, GeoJSON export (WGS84) |
| Farm registry | Anonymous farm codes, GPS, varieties, irrigation, management; no private farmer details |
| Field survey | Mobile-first visit forms, palm-level records, ecological variables, photos, offline queue |
| Evidence verification | Four statuses, reviewer workflow, preserved history |
| Literature evidence | Published baseline and Tunisia → El Oued dispersal story, with citations and confidence |
| Ecological risk assessment | Interpretable modelling only when verified data are sufficient |
| Spatial analysis | Distribution mapping, KDE, Moran's I, hotspot analysis — only with real tests |
| Surveillance recommendations | Reasoned field actions, seasonal timing, no unsupported treatment advice |
| Reports and export | Farm/visit/municipality reports, CSV and GeoJSON datasets |

## Scientific safeguards (mandatory)

These rules are enforced in the data model and server logic, not just labelled
in the interface:

1. **No fabricated observations, coordinates or statistics.** Every number is
   calculated from entered records or cited literature.
2. **A farmer report or damage signs alone never become confirmed presence.**
3. **A negative visit is "not detected during visit" — never "pest-free."**
   Unsurveyed areas are "no information", never pest-free.
4. **Confirmation requires qualified verification**: adult fore-tibia
   morphology/photo, rearing to adult, or COI barcoding — because larvae
   cannot be separated from *O. elegans*. Verifier, date, method and confidence
   are stored; the original submission and its history are preserved.
5. **Modelled ecological risk is distinct from occurrence.** When verified
   data are insufficient, the platform states *"Insufficient verified data for
   a reliable risk prediction"* instead of inventing scores or thresholds.
6. **Literature records stay separate from field records**, with citations,
   coordinate-precision labels and verification flags. Records without
   published coordinates are never plotted as exact points.
7. **Personal farmer information stays private.** Public viewers see approved
   aggregates only — never farm locations or unverified records.

## Technology (production)

- **Frontend:** Next.js / React / TypeScript, responsive, EN/FR/AR with RTL
- **Database:** Supabase PostgreSQL with PostGIS (QGIS-compatible, WGS84),
  chosen because one managed service provides the spatial database, auth,
  private photo storage and row-level security on a free tier that fits the
  Vercel deployment
- **Map:** Leaflet, with sourced boundary datasets and attribution
- **Authentication:** Supabase Auth, invite-only — admin, researcher, field
  technician, reviewer; public (no account) sees aggregates only
- **Storage:** private Supabase bucket `evidence-photos`, signed URLs,
  linked to farm and visit records
- **Deployment:** Vercel (frontend) + Supabase (database/auth/storage)
- **Export:** CSV, GeoJSON; PDF reports via print

## Roadmap

Development follows six phases — foundation, field data, GIS, scientific
analysis, decision support, testing/deployment. See
[docs/ROADMAP.md](docs/ROADMAP.md) for status per phase.

## Repository layout

```
src/    Next.js app (App Router), components, lib (evidence rules, permissions,
        i18n, store, supabase clients/repositories), proxy.ts (session + route guard)
public/ Static assets, incl. geo/ boundary GeoJSON (see docs/BOUNDARIES.md)
docs/   Architecture, database design, roadmap, literature evidence, research
        questions, SUPABASE-SETUP.md (backend activation guide)
supabase/ Backend migration SQL (tables, triggers, RLS, aggregate views, bucket)
db/     Original PostgreSQL/PostGIS schema design (schema.sql)
data/   Literature-derived datasets (CSV) with provenance and precision flags
```

## Running

Requires Node.js 20+ (verified on Node 24, npm 10).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # evidence-rule unit tests (vitest)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm run build      # production build
npm start          # serve the production build
```

No environment variables are required: without them the app runs in local
demo mode. To activate the real backend, follow `docs/SUPABASE-SETUP.md`
(create the Supabase project, run the migration, make yourself admin by
SQL, set `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` in
Vercel, redeploy). Variable names only in `.env.example` — real secrets
never enter git, and the Supabase `service_role` key is never used. Literature pages read `data/*.csv` server-side at build/request
time, so the app and the published datasets cannot drift apart.

## Contributing

This is a research project. Changes land in small, reviewed batches:
one theme per pull request, checks run before merge, and scientific-safeguard
changes require explicit review against the rules above.
