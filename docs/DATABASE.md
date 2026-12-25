# Database design

PostgreSQL with PostGIS, hosted on Supabase. Deployable DDL (tables,
evidence triggers, Row Level Security, public aggregate views, private
photo bucket): [`supabase/migrations/`](../supabase/migrations/) — activation
steps in [`SUPABASE-SETUP.md`](SUPABASE-SETUP.md). The original design DDL
remains at [`db/schema.sql`](../db/schema.sql); literature/risk/market tables
stay CSV/app-side for now so published records are never duplicated into
field statistics. In the Supabase schema `users` becomes `profiles`
(role nullable until admin-assigned) and anon can read only
`public_field_aggregates` / `public_commune_aggregates`.
All geometries are WGS84 (`geometry(..., 4326)`) for QGIS-compatible exchange.

## Tables

| Table | Contents |
|---|---|
| `users` | Accounts and one of five roles |
| `farms` | Anonymous farm codes, municipality, recorded GPS + accuracy, varieties, irrigation, management, movement origins |
| `visits` | One row per field visit (repeat visits stay separate), effort, submitted vs current evidence status |
| `palm_observations` | Palm-level records within a visit |
| `pest_evidence` | Original evidence submission: life stages, damage, farmer report, identification method |
| `environmental_variables` | Soil, moisture, manure/residues, maintenance, sanitation, offshoot/manure origins |
| `photographs` | Photo metadata; files in secure object storage, never in git |
| `verification_records` | Reviewer decisions with verifier, method, confidence, written basis |
| `literature_records` | Published records with citations, status and verification flags |
| `detection_sites` | Literature detection sites with verbatim coordinates and precision |
| `markets` | Date/palm markets — movement context, not occurrence evidence |
| `risk_models` / `risk_predictions` | Versioned models and their predictions, separate from occurrence |
| `map_layers` | Layer provenance: source, licence, precision note, public visibility |

## Integrity rules that carry the science

- **Four evidence statuses only** (`confirmed`, `suspected`, `not_detected`,
  `uncertain`). There is no `pest_free` value: a negative visit is
  *not detected during visit*, and unsurveyed areas simply have no record.
- **Submission can never be confirmed** — a check constraint rejects
  `submitted_status = 'confirmed'`. Status derivation at submission maps any
  evidence (including farmer report/damage) to at most `suspected`.
- **Confirmation requires verification** — `verification_records` rejects a
  `confirmed` result without an identification method of adult fore-tibia
  morphology/photo, rearing to adult, or COI, plus a confidence level and a
  written basis. Larvae alone cannot confirm (confusion with *O. elegans*).
  The application layer must additionally guarantee that
  `visits.current_status = 'confirmed'` implies a confirming verification row
  exists, and that only admin/reviewer roles can insert one.
- **Coordinates only when real** — geometry columns are nullable; GPS accuracy
  requires a geometry; literature points require exact-precision coordinates;
  malformed published coordinates are stored as verbatim text with no geometry.
- **Literature ≠ field data** — separate tables, separate statistics. Literature
  rows carry `status` (`verified` / `unconfirmed` / `historical` / `secondary`)
  and `verification_flag` for records pending re-check against originals.
- **Risk ≠ occurrence** — predictions reference a versioned model with training
  data reference, predictors, validation, performance and limitations. No
  model is created below documented data minima.
- **Privacy** — farms use anonymous codes; no farmer names or contact details
  are modelled. Public access is aggregates only, enforced server-side.

## Conventions

- UUID primary keys (`gen_random_uuid()`), foreign keys on every relationship.
- `client_submission_id` on visits makes offline sync idempotent.
- Original submissions are immutable; corrections and verifications are new
  rows, preserving provenance and history.
- Exports (CSV/GeoJSON) always include evidence status, source and precision
  columns so downstream QGIS/thesis use cannot silently upgrade a record.
