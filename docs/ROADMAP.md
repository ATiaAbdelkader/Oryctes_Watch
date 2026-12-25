# Roadmap

Six phases. The Muse Space prototype already exercises all six at prototype
level; this repository rebuilds them for production with real accounts and a
spatial database. A phase is done only when its workflows are tested —
including empty-data, permission and phone-width cases.

## Phase 1 — Foundation
- [x] Inspect context: no prior production repo; prototype validated the workflow
- [x] Architecture and database schema (this snapshot)
- [x] Scaffold Next.js app with lint/typecheck/test scripts (CI workflow pending)
- [~] Authentication and five roles, server-enforced: Supabase Auth +
      profiles.role + RLS + route guard implemented; activation pending
      (create Supabase project, run migration, set Vercel env vars —
      docs/SUPABASE-SETUP.md). Demo mode until then
- [x] Navigation shell, dashboard with honest empty states, EN/FR/AR + RTL

## Phase 2 — Field data
- [x] Prototype: farm registry, survey forms, evidence rules, photo upload,
      offline queue, CSV import/export
- [~] Farm registry and field survey (incl. offshoot/manure/
      planting-material origin questions) on async repository interfaces:
      Supabase/PostGIS when configured, localStorage demo otherwise
- [~] Evidence verification with identification-method requirement
      unit-tested and enforced by database triggers/RLS in the migration;
      live enforcement test pending backend activation
- [~] Secure photo storage implemented (private bucket, signed URLs,
      role policies); offline sync with idempotent submissions still pending
- [ ] CSV import/export with provenance columns

## Phase 3 — GIS
- [x] Prototype: wilaya borders (58, OCHA/HDX), El Oued commune polygons (22)
      with 2012–2024 year slider, literature points, markets layer,
      surveillance-priority tiers, GeoJSON export
- [x] Production Leaflet map: literature/farm layers, markets list, wilaya
      borders (58) and El Oued commune polygons (22) with 2012–2024
      literature-status year slider, sourced OCHA COD-AB via HDX (CC BY-IGO),
      simplified with shared edges (docs/BOUNDARIES.md)
- [ ] Filters (date, evidence, commune), farm history, permitted-data export

## Phase 4 — Scientific analysis
- [x] Prototype: descriptive indicators; risk/spatial modules that refuse on
      insufficient verified data
- [ ] Descriptive indicators from field records
- [ ] Spatial analysis workspace (KDE, Moran's I, hotspots) with real tests
- [ ] Ecological association analysis; interpretable risk model framework
      (logistic regression first), validation and uncertainty reporting
- [ ] Model registry: version, training data reference, predictors, method,
      performance, limitations, classification method

## Phase 5 — Decision support
- [x] Prototype: reasoned recommendations, seasonal trap calendar, reports,
      public aggregates-only boundary, multilingual interface
- [ ] Production recommendations engine with per-action reasons and timing
- [ ] Reporting centre (farm/visit/commune/spatial/risk; CSV/GeoJSON; PDF print)
- [~] Public/private boundary implemented in RLS (anon = aggregate views
      only); end-to-end audit pending backend activation

## Phase 6 — Testing and deployment
- [ ] Workflow tests: register farm → visit → verification → dashboard/map
- [ ] Blocked-path tests: farmer-report-only and larva-only records cannot be
      confirmed; public viewer cannot reach farm-level data
- [ ] Mobile usability on a low-end Android phone; tables without sideways scroll
- [ ] Database relationship and migration tests; calculation verification
- [~] Deployment live on Vercel (demo mode); backend activation guide
      written (docs/SUPABASE-SETUP.md); production release with real
      accounts pending activation

## Documentary milestones (parallel, research-side)
- [ ] Obtain INPV 2012–2014 first-record dossier and DSA El Oued commune
      originals to settle exact dates and upgrade the commune chronology
- [ ] Re-verify Rais thesis GPS/counts and Mouane et al. commune table against
      originals; clear the in-app verification-pending flags
- [ ] Resolve Tolga/Biskra report by voucher re-examination and targeted survey
