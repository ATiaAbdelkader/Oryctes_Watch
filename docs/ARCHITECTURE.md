# Architecture

OryctesWatch – Oued Souf is a field-to-decision surveillance platform. A
working prototype (Muse Space `orycteswatch-oued-souf`) validates the
workflow; this repository builds the production version for multiple field
users.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js / React / TypeScript | Existing project experience; responsive field forms; EN/FR/AR + RTL |
| Database | Supabase PostgreSQL + PostGIS | Relational integrity, spatial queries, QGIS-compatible WGS84 GeoJSON; one managed service also provides auth, storage and RLS on a free tier |
| Map | Leaflet | Layer control, markers, polygons, filters |
| Auth | Supabase Auth (invite-only) | Email/password + magic link; role in `profiles.role`, enforced by RLS; no guest sign-in, no self-claimed admin |
| Photo storage | Private Supabase bucket `evidence-photos` | Signed URLs, role policies; linked to farm + visit, never in git |
| Deployment | Vercel + Supabase | Simple operations for a research team; demo mode until env vars are set (docs/SUPABASE-SETUP.md) |

## Modules

1. **Dashboard** — indicators computed from field records only. Literature
   baseline shown separately, never merged into field statistics.
2. **GIS map** — layers below; search by commune/farm ID; date, evidence and
   commune filters; farm inspection history; permitted-data export.
3. **Farm registry** — create/edit/search/archive; anonymous codes; GPS with
   accuracy; varieties, irrigation, management, residue practices.
4. **Field survey** — mobile-first visit form linked to a farm: visit effort,
   palm-level records, ecological/management variables, pest evidence, photos,
   and movement-origin questions (offshoot origin, planting-material source,
   manure origin) derived from the dispersal literature.
5. **Evidence verification** — reviewer queue; four statuses; identification
   method required to confirm; full history preserved.
6. **Literature evidence** — published baseline, dispersal timeline, detection
   sites, pathway ratings, other-wilaya status; citations and confidence.
7. **Risk assessment** — interpretable models (logistic regression first) only
   above documented data minima; otherwise an explicit insufficient-data state.
8. **Spatial analysis** — distribution, KDE, global Moran's I, local clustering,
   hotspots; significance claimed only from calculated tests.
9. **Recommendations** — reasoned actions with seasonal timing (flight
   April–December, peak August; hibernation January–March).
10. **Reports/export** — farm, visit, confirmed/suspected, commune, spatial and
    risk reports with date range, source and evidence class; CSV/GeoJSON.

## Roles and permissions

Enforced on the server from verified identity — never from a client-side or
stored switch alone. Implementation: Supabase Auth session (refreshed in
`src/proxy.ts`, which also redirects public visitors away from farm-level
modules), `profiles.role`, and Postgres Row Level Security policies plus
evidence-rule triggers in `supabase/migrations/`. The role switcher exists
only in local demo mode (no Supabase env vars) and is labelled as a preview.
New accounts start with no role (public view) until an admin assigns one;
the first admin is created by SQL.

| Capability | Admin | Researcher | Field technician | Reviewer | Public |
|---|:---:|:---:|:---:|:---:|:---:|
| Manage users/configuration | ✓ | | | | |
| View farm-level records & coordinates | ✓ | ✓ | assigned farms | evidence queue | |
| Register farms / submit visits / upload photos | ✓ | ✓ | ✓ | | |
| Verify observations (confirm/reject) | ✓ | | | ✓ | |
| Analyse data, build risk models | ✓ | ✓ | | | |
| Generate reports and exports | ✓ | ✓ | own submissions | | |
| Public maps and aggregated statistics | ✓ | ✓ | ✓ | ✓ | ✓ |

**Public/private boundary:** public and unauthenticated viewers receive only
approved aggregates and commune-level literature status. Farm records,
coordinates, photographs, users, recommendations and models are withheld
server-side. A shared link can never create state that changes the owner's or
anyone else's role.

## Data flow

```
Field technician (phone, possibly offline)
  → visit form + photos queued locally
  → sync when connectivity returns (idempotent submission IDs)
  → server validation + evidence-status derivation
       (submission can never derive CONFIRMED)
  → reviewer queue → verification record (verifier, method, confidence)
  → dashboard / map / analysis read verified state
  → recommendations with reasons and seasonal timing
  → exports (CSV / GeoJSON, WGS84) for QGIS and thesis analysis
```

Literature data enter through a separate, curated import path
(`data/*.csv` → `literature_records` / `detection_sites`) with citations and
verification flags, and are never counted as field observations.

## Offline field workflow

- Forms and reference data (farm list, commune list) cached on device.
- Visits and photos queued with client-generated UUIDs; sync is idempotent so
  retries cannot duplicate a visit.
- GPS captured with accuracy; a record without GPS is stored as such — a
  position is never estimated.
- Conflict rule: server verification state wins; original submissions are
  immutable once synced, corrections are new records linked to the original.

## Map layers and precision rules

| Layer | Geometry | Precision rule |
|---|---|---|
| Wilaya borders (58) | Polygons, OCHA COD-AB via HDX (CC BY-IGO) | Orientation only; no wilaya shaded by occurrence/risk |
| El Oued commune borders (22) + year slider 2012–2024 | Polygons, same source family | Commune literature status per year; no-record = "no information" |
| Farm observations | Points from entered GPS | Only user-entered WGS84 coordinates; GPS-less farms listed, never plotted |
| Literature points | Points | Only coordinates published in the source, flagged for re-verification where applicable |
| Commune literature records | Commune polygons/tables | Never pins or town centroids |
| Date & palm markets (12) | Points | Exact market location vs town locator labelled per pin |
| Surveillance priority tiers | Dashed outlines | "Inspect first" ordering with reasons — not modelled risk, not occurrence |
| Hypothesised pathways | Dashed, off by default | Labelled hypothesis; no invented routes or crossing points |
| Modelled risk zones | Polygons | Only from a validated, versioned model; distinct from occurrence |

Evidence symbology keeps confirmed, suspected, not-detected-during-visit,
uncertain, unsurveyed/no-information and modelled risk visually and verbally
distinct in every view and export.
