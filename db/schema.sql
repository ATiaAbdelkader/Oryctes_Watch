-- OryctesWatch – Oued Souf: PostgreSQL / PostGIS schema (foundation snapshot)
--
-- Scientific safeguards encoded here:
--   * Evidence status has exactly four values. A submission can never be
--     stored as CONFIRMED without a verification record carrying a verifier
--     and an identification method (adult fore-tibia morphology/photo,
--     rearing to adult, or COI) -- larvae cannot be separated from
--     O. elegans, and farmer report / damage alone never confirm presence.
--   * 'not_detected' means "not detected during visit". There is deliberately
--     no 'pest_free' value anywhere in this schema.
--   * Coordinates are stored only when actually recorded/published.
--     Geometry columns are nullable; a missing position stays missing.
--   * Literature records live in their own tables, separate from field
--     records, with citations, precision and verification flags.
--   * Modelled risk (risk_predictions) is structurally separate from
--     occurrence (visits / pest_evidence / detection_sites).

BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------

CREATE TYPE user_role AS ENUM (
    'admin', 'researcher', 'field_technician', 'reviewer', 'public'
);

-- The four evidence statuses. No 'pest_free': a negative visit is
-- 'not_detected' (during that visit), and unsurveyed means no record at all.
CREATE TYPE evidence_status AS ENUM (
    'confirmed', 'suspected', 'not_detected', 'uncertain'
);

CREATE TYPE identification_method AS ENUM (
    'adult_fore_tibia_morphology',  -- incl. diagnostic adult photograph
    'rearing_to_adult',
    'coi_barcoding',
    'not_identified'                -- larva/damage/report only: cannot confirm
);

CREATE TYPE coordinate_precision AS ENUM (
    'exact_recorded_gps',           -- field GPS recorded at the site
    'exact_published_gps',          -- coordinates published in a cited source
    'locality_only',                -- commune/locality known, no coordinates
    'town_locator',                 -- town-level locator (e.g. markets), not exact site
    'malformed_do_not_plot'         -- published but invalid/ambiguous format
);

CREATE TYPE verification_decision AS ENUM ('confirm', 'reject', 'downgrade', 'request_more_evidence');

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name  TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    role          user_role NOT NULL DEFAULT 'public',
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE users IS 'Platform accounts. Role is enforced server-side from verified identity.';
COMMENT ON COLUMN users.email IS 'Login identifier only; never exported in public datasets.';

-- ---------------------------------------------------------------------------
-- Farms (anonymous codes; no private farmer information)
-- ---------------------------------------------------------------------------

CREATE TABLE farms (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_code                 TEXT NOT NULL UNIQUE,  -- anonymous code, e.g. OW-F-0001
    name_or_code              TEXT,
    municipality              TEXT NOT NULL,
    locality                  TEXT,
    geom                      geometry(Point, 4326), -- WGS84; NULL if not recorded
    gps_accuracy_m            NUMERIC CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
    area_ha                   NUMERIC CHECK (area_ha IS NULL OR area_ha > 0),
    palm_count                INTEGER CHECK (palm_count IS NULL OR palm_count >= 0),
    palm_varieties            TEXT[] NOT NULL DEFAULT '{}',
    irrigation_system         TEXT,
    grove_management          TEXT,
    organic_residue_management TEXT,
    offshoot_origin           TEXT,  -- planting-material provenance (dispersal pathway)
    planting_material_source  TEXT,
    manure_origin             TEXT,
    registered_by             UUID REFERENCES users(id),
    registered_on             DATE NOT NULL DEFAULT CURRENT_DATE,
    archived_at               TIMESTAMPTZ,
    notes                     TEXT,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Accuracy is meaningless without a position.
    CONSTRAINT farms_accuracy_needs_geom
        CHECK (geom IS NOT NULL OR gps_accuracy_m IS NULL)
);
CREATE INDEX farms_geom_idx ON farms USING GIST (geom);
CREATE INDEX farms_municipality_idx ON farms (municipality);
COMMENT ON COLUMN farms.geom IS 'Recorded GPS only. Never estimated, geocoded or replaced by a town centroid.';

-- ---------------------------------------------------------------------------
-- Visits (every visit separate, so repeat visits analyse correctly)
-- ---------------------------------------------------------------------------

CREATE TABLE visits (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_submission_id  UUID UNIQUE,  -- offline queue idempotency key
    farm_id               UUID NOT NULL REFERENCES farms(id),
    visit_date            DATE NOT NULL,
    observer_id           UUID REFERENCES users(id),
    observer_name         TEXT,
    geom                  geometry(Point, 4326),
    gps_accuracy_m        NUMERIC CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
    inspection_minutes    INTEGER CHECK (inspection_minutes IS NULL OR inspection_minutes > 0),
    palms_inspected       INTEGER NOT NULL DEFAULT 0 CHECK (palms_inspected >= 0),
    -- Status as derived at submission. Derivation logic must never produce
    -- 'confirmed'; confirmation happens only via verification_records.
    submitted_status      evidence_status NOT NULL DEFAULT 'uncertain',
    -- Current verified status; maintained by verification workflow.
    current_status        evidence_status NOT NULL DEFAULT 'uncertain',
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT visits_submission_never_confirmed
        CHECK (submitted_status <> 'confirmed'),
    CONSTRAINT visits_accuracy_needs_geom
        CHECK (geom IS NOT NULL OR gps_accuracy_m IS NULL)
);
CREATE INDEX visits_farm_idx ON visits (farm_id, visit_date);
CREATE INDEX visits_status_idx ON visits (current_status);
CREATE INDEX visits_geom_idx ON visits USING GIST (geom);
COMMENT ON COLUMN visits.current_status IS
    'not_detected = not detected during this visit. It never means pest-free.';

-- Palm-level observations within a visit
CREATE TABLE palm_observations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id        UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    palm_code       TEXT,
    variety         TEXT,
    estimated_age_years NUMERIC CHECK (estimated_age_years IS NULL OR estimated_age_years >= 0),
    condition       TEXT,
    visible_damage  TEXT,
    is_infested     BOOLEAN,  -- NULL = not assessed; never default to FALSE
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX palm_observations_visit_idx ON palm_observations (visit_id);

-- Pest evidence recorded during a visit (original submission, immutable)
CREATE TABLE pest_evidence (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id              UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    palm_observation_id   UUID REFERENCES palm_observations(id),
    adult_observed        BOOLEAN NOT NULL DEFAULT FALSE,
    larva_observed        BOOLEAN NOT NULL DEFAULT FALSE,
    pupa_observed         BOOLEAN NOT NULL DEFAULT FALSE,
    galleries_observed    BOOLEAN NOT NULL DEFAULT FALSE,
    characteristic_damage BOOLEAN NOT NULL DEFAULT FALSE,
    farmer_report         BOOLEAN NOT NULL DEFAULT FALSE,
    identification_method identification_method NOT NULL DEFAULT 'not_identified',
    notes                 TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX pest_evidence_visit_idx ON pest_evidence (visit_id);
COMMENT ON TABLE pest_evidence IS
    'Farmer report or damage alone can only support SUSPECTED. Larva-only '
    'evidence stays unconfirmed until rearing/COI (O. elegans confusion).';

-- Ecological / management variables per visit
CREATE TABLE environmental_variables (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id                UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    irrigation_type         TEXT,
    soil_texture            TEXT,
    soil_moisture           TEXT,
    manure_present          BOOLEAN,
    manure_origin           TEXT,
    organic_residues        BOOLEAN,
    decomposing_plant_material BOOLEAN,
    grove_maintenance       TEXT,
    sanitation_practices    TEXT,
    offshoot_origin         TEXT,
    planting_material_source TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX environmental_variables_visit_idx ON environmental_variables (visit_id);

-- Photographs (files in secure object storage; metadata here)
CREATE TABLE photographs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id         UUID REFERENCES farms(id),
    visit_id        UUID REFERENCES visits(id),
    storage_key     TEXT NOT NULL UNIQUE,  -- object-storage key, not a public URL
    caption         TEXT,
    taken_at        TIMESTAMPTZ,
    geom            geometry(Point, 4326),
    uploaded_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT photographs_linked CHECK (farm_id IS NOT NULL OR visit_id IS NOT NULL)
);
CREATE INDEX photographs_visit_idx ON photographs (visit_id);

-- ---------------------------------------------------------------------------
-- Verification (history preserved; original submission never overwritten)
-- ---------------------------------------------------------------------------

CREATE TABLE verification_records (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id              UUID NOT NULL REFERENCES visits(id),
    verifier_id           UUID NOT NULL REFERENCES users(id),
    decision              verification_decision NOT NULL,
    resulting_status      evidence_status NOT NULL,
    identification_method identification_method NOT NULL DEFAULT 'not_identified',
    identification_confidence TEXT CHECK (identification_confidence IN ('high', 'medium', 'low')),
    evidence_basis        TEXT NOT NULL,  -- written basis, required for audit
    verified_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Confirmation is impossible without a real identification method.
    CONSTRAINT verification_confirm_needs_method CHECK (
        resulting_status <> 'confirmed'
        OR identification_method IN (
            'adult_fore_tibia_morphology', 'rearing_to_adult', 'coi_barcoding')
    ),
    CONSTRAINT verification_confirm_needs_confidence CHECK (
        resulting_status <> 'confirmed' OR identification_confidence IS NOT NULL
    )
);
CREATE INDEX verification_visit_idx ON verification_records (visit_id, verified_at);
COMMENT ON TABLE verification_records IS
    'A visit may reach CONFIRMED only through a row here, with verifier, '
    'method, confidence and written basis. Enforce in the application layer '
    'that visits.current_status = confirmed implies such a row exists '
    '(trigger or transactional check), and that only admin/reviewer roles insert.';

-- ---------------------------------------------------------------------------
-- Literature evidence (separate from field records)
-- ---------------------------------------------------------------------------

CREATE TABLE literature_records (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_code       TEXT NOT NULL UNIQUE,  -- e.g. DZ-OA-05, DZ-OA-U1
    taxon_as_published TEXT NOT NULL,
    locality_as_published TEXT NOT NULL,
    municipality      TEXT,
    wilaya            TEXT,
    country           TEXT NOT NULL,
    observation_date_text TEXT,              -- as published; may be a range
    observation_year  INTEGER,
    publication_year  INTEGER,
    host              TEXT,
    life_stage        TEXT,
    evidence_strength TEXT,
    abundance_as_published TEXT,
    status            TEXT NOT NULL DEFAULT 'verified'
                      CHECK (status IN ('verified', 'unconfirmed', 'historical', 'secondary')),
    verification_flag TEXT,  -- e.g. re_verify_against_original
    citation          TEXT NOT NULL,
    source_url        TEXT,
    notes             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detection_sites (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    literature_record_id  UUID REFERENCES literature_records(id),
    site_name             TEXT NOT NULL,
    municipality          TEXT,
    wilaya_or_governorate TEXT,
    country               TEXT NOT NULL,
    date_text             TEXT,
    life_stage            TEXT,
    numbers_as_published  TEXT,
    coordinates_as_published TEXT,  -- verbatim string from the source
    geom                  geometry(Point, 4326),  -- only if coordinates are valid as published
    coordinate_precision  coordinate_precision NOT NULL DEFAULT 'locality_only',
    evidence_grade        TEXT,
    citation              TEXT NOT NULL,
    source_url            TEXT,
    verification_flag     TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- A point may exist only for exact recorded/published GPS.
    CONSTRAINT detection_sites_point_needs_exact_precision CHECK (
        geom IS NULL
        OR coordinate_precision IN ('exact_recorded_gps', 'exact_published_gps')
    )
);
CREATE INDEX detection_sites_geom_idx ON detection_sites USING GIST (geom);
COMMENT ON TABLE detection_sites IS
    'Literature detection sites. Malformed published coordinates are kept as '
    'verbatim text with geom NULL and precision malformed_do_not_plot.';

-- Date & palm markets: trade/movement context, NOT occurrence evidence.
CREATE TABLE markets (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                  TEXT NOT NULL,
    name_ar               TEXT,
    basin                 TEXT,
    wilaya                TEXT,
    geom                  geometry(Point, 4326),
    coordinate_precision  coordinate_precision NOT NULL DEFAULT 'town_locator',
    market_day            TEXT,
    note                  TEXT,
    source_url            TEXT,
    verification_flag     TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT markets_point_needs_precision CHECK (
        geom IS NULL
        OR coordinate_precision IN ('exact_recorded_gps', 'exact_published_gps', 'town_locator')
    )
);
CREATE INDEX markets_geom_idx ON markets USING GIST (geom);
COMMENT ON TABLE markets IS
    'Surveillance context only (offshoot/manure movement). A market pin is '
    'never evidence of Oryctes presence. Town locators must be labelled as such.';

-- ---------------------------------------------------------------------------
-- Risk modelling (modelled risk is not occurrence)
-- ---------------------------------------------------------------------------

CREATE TABLE risk_models (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                  TEXT NOT NULL,
    version               TEXT NOT NULL,
    training_dataset_ref  TEXT NOT NULL,
    predictors            TEXT[] NOT NULL DEFAULT '{}',
    method                TEXT NOT NULL,  -- e.g. logistic regression
    trained_on            DATE,
    validation_method     TEXT,
    performance           JSONB,          -- measured indicators only
    limitations           TEXT NOT NULL,
    classification_method TEXT,           -- documented, justified thresholds only
    created_by            UUID REFERENCES users(id),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (name, version)
);
COMMENT ON TABLE risk_models IS
    'No model row may be created from fabricated data. Below documented data '
    'minima the application reports insufficient verified data instead.';

CREATE TABLE risk_predictions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    risk_model_id   UUID NOT NULL REFERENCES risk_models(id),
    farm_id         UUID REFERENCES farms(id),
    municipality    TEXT,
    geom            geometry(Geometry, 4326),
    predicted_probability NUMERIC CHECK (
        predicted_probability IS NULL
        OR (predicted_probability >= 0 AND predicted_probability <= 1)),
    risk_class      TEXT,
    uncertainty     TEXT,
    predicted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT risk_predictions_target CHECK (
        farm_id IS NOT NULL OR municipality IS NOT NULL OR geom IS NOT NULL)
);
CREATE INDEX risk_predictions_model_idx ON risk_predictions (risk_model_id);
CREATE INDEX risk_predictions_geom_idx ON risk_predictions USING GIST (geom);

-- Map layer registry (provenance for every layer shown)
CREATE TABLE map_layers (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug          TEXT NOT NULL UNIQUE,
    title         TEXT NOT NULL,
    layer_kind    TEXT NOT NULL,  -- boundary, occurrence, literature, market, priority, hypothesis, risk
    source_name   TEXT NOT NULL,
    source_url    TEXT,
    licence       TEXT,
    precision_note TEXT,
    is_public     BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE map_layers IS
    'Every map layer carries its source, licence and precision note. '
    'Hypothesis and priority layers must be labelled as such in the UI.';

COMMIT;
