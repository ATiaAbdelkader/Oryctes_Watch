-- OryctesWatch – Oued Souf: Supabase backend (PostgreSQL + PostGIS + Auth + RLS)
--
-- Run ONCE in the Supabase SQL editor (see docs/SUPABASE-SETUP.md).
-- Adapts db/schema.sql to Supabase: profiles hang off auth.users, Row Level
-- Security enforces the five-role model, and triggers enforce the scientific
-- safeguards in the database itself (not only in the UI):
--   * evidence status has exactly four values; there is no 'pest_free';
--   * a submission can never be stored as 'confirmed';
--   * farmer report / damage / galleries alone can never confirm presence;
--   * larva-only evidence can confirm only via rearing to adult or COI
--     (larvae cannot be separated from Oryctes elegans);
--   * confirmation requires a verifier (not the submitter), an allowed
--     identification method, a confidence level and a written basis;
--   * verification history is append-only; the original submission is kept;
--   * coordinates exist only when recorded; geometry is derived from the
--     recorded latitude/longitude, never estimated or geocoded;
--   * anon/public can read ONLY aggregate views: no farm rows, no
--     coordinates, no personal data.
-- There is deliberately NO public first-admin claim and NO anonymous guest
-- sign-in. The first admin is created by SQL (setup guide, step 6).
-- Literature stays CSV-driven in the app (data/*.csv) and is not duplicated
-- here, so published records can never be counted as field observations.

begin;

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

set local search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------

-- Authenticated roles. "Public" is not an account: it is the anon role,
-- which can read only the aggregate views at the bottom of this file.
create type public.app_role as enum ('admin', 'researcher', 'field_technician', 'reviewer');

-- The four evidence statuses. No 'pest_free': a negative visit is
-- 'not_detected' (during that visit); unsurveyed means no record at all.
create type public.evidence_status as enum ('confirmed', 'suspected', 'not_detected', 'uncertain');

create type public.identification_method as enum (
  'adult_fore_tibia_morphology',
  'adult_photo_review',
  'rearing_to_adult',
  'coi_barcoding',
  'not_identified'  -- larva/damage/report only: can never confirm
);

create type public.identification_confidence as enum ('high', 'medium', 'low');

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user; role assigned by an admin, never self-claimed)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text not null default '',
  -- NULL = account exists but no role assigned yet: no field-data access.
  role         public.app_role,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is
  'Role is assigned by an admin (or SQL for the first admin). A new account '
  'starts with role NULL and can access no field data until assigned.';

-- Create a profile automatically when an auth user is created (invite-only:
-- public sign-ups are disabled in the dashboard, see setup guide).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Farms (anonymous codes; no private farmer information)
-- ---------------------------------------------------------------------------

create table public.farms (
  id                        uuid primary key default gen_random_uuid(),
  farm_code                 text not null unique,  -- anonymous code, e.g. OW-TL-001
  municipality              text not null,
  locality                  text not null default '',
  latitude                  double precision,
  longitude                 double precision,
  geom                      extensions.geometry(Point, 4326),  -- derived, see trigger
  gps_accuracy_m            numeric check (gps_accuracy_m is null or gps_accuracy_m >= 0),
  area_ha                   numeric check (area_ha is null or area_ha > 0),
  palm_count                integer check (palm_count is null or palm_count >= 0),
  palm_varieties            text not null default '',
  irrigation_system         text not null default '',
  grove_management          text not null default '',
  organic_residue_management text not null default '',
  offshoot_origin           text not null default '',  -- dispersal pathway
  planting_material_source  text not null default '',
  manure_origin             text not null default '',
  registered_on             date not null default current_date,
  notes                     text not null default '',
  archived                  boolean not null default false,
  created_by                uuid references public.profiles (id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint farms_gps_pair check ((latitude is null) = (longitude is null)),
  constraint farms_lat_range check (latitude is null or (latitude >= -90 and latitude <= 90)),
  constraint farms_lng_range check (longitude is null or (longitude >= -180 and longitude <= 180)),
  constraint farms_accuracy_needs_gps check (latitude is not null or gps_accuracy_m is null)
);
create index farms_geom_idx on public.farms using gist (geom);
create index farms_municipality_idx on public.farms (municipality);
create index farms_created_by_idx on public.farms (created_by);
comment on column public.farms.geom is
  'Derived from recorded GPS only. Never estimated, geocoded or replaced by a town centroid.';

-- ---------------------------------------------------------------------------
-- Visits (every visit separate, so repeat visits analyse correctly)
-- ---------------------------------------------------------------------------

create table public.visits (
  id                    uuid primary key default gen_random_uuid(),
  client_submission_id  uuid unique,  -- offline queue idempotency key
  farm_id               uuid not null references public.farms (id),
  visit_date            date not null,
  observer_id           uuid references public.profiles (id),
  observer_name         text not null default '',
  latitude              double precision,
  longitude             double precision,
  geom                  extensions.geometry(Point, 4326),
  gps_accuracy_m        numeric check (gps_accuracy_m is null or gps_accuracy_m >= 0),
  inspection_minutes    integer check (inspection_minutes is null or inspection_minutes > 0),
  palms_inspected       integer not null default 0 check (palms_inspected >= 0),
  -- Derived at submission; derivation can never produce 'confirmed'.
  submitted_status      public.evidence_status not null default 'uncertain',
  -- Maintained ONLY by the verification trigger.
  current_status        public.evidence_status not null default 'uncertain',
  created_by            uuid references public.profiles (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint visits_submission_never_confirmed check (submitted_status <> 'confirmed'),
  constraint visits_gps_pair check ((latitude is null) = (longitude is null)),
  constraint visits_lat_range check (latitude is null or (latitude >= -90 and latitude <= 90)),
  constraint visits_lng_range check (longitude is null or (longitude >= -180 and longitude <= 180)),
  constraint visits_accuracy_needs_gps check (latitude is not null or gps_accuracy_m is null)
);
create index visits_farm_idx on public.visits (farm_id, visit_date);
create index visits_status_idx on public.visits (current_status);
create index visits_geom_idx on public.visits using gist (geom);
create index visits_created_by_idx on public.visits (created_by);
comment on column public.visits.current_status is
  'not_detected = not detected during this visit. It never means pest-free.';

create table public.palm_observations (
  id                  uuid primary key default gen_random_uuid(),
  visit_id            uuid not null references public.visits (id) on delete cascade,
  palm_code           text not null default '',
  variety             text not null default '',
  estimated_age_years numeric check (estimated_age_years is null or estimated_age_years >= 0),
  condition           text not null default '',
  visible_damage      text not null default '',
  created_at          timestamptz not null default now()
);
create index palm_observations_visit_idx on public.palm_observations (visit_id);

-- Original pest-evidence submission (immutable once written).
create table public.pest_evidence (
  id                    uuid primary key default gen_random_uuid(),
  visit_id              uuid not null references public.visits (id) on delete cascade,
  palm_observation_id   uuid references public.palm_observations (id),
  adult_observed        boolean not null default false,
  larva_observed        boolean not null default false,
  pupa_observed         boolean not null default false,
  galleries_observed    boolean not null default false,
  characteristic_damage boolean not null default false,
  farmer_report         boolean not null default false,
  identification_method public.identification_method not null default 'not_identified',
  notes                 text not null default '',
  created_at            timestamptz not null default now()
);
create index pest_evidence_visit_idx on public.pest_evidence (visit_id);
comment on table public.pest_evidence is
  'Farmer report or damage alone can only support SUSPECTED. Larva-only '
  'evidence stays unconfirmed until rearing/COI (O. elegans confusion).';

create table public.environmental_variables (
  id                         uuid primary key default gen_random_uuid(),
  visit_id                   uuid not null references public.visits (id) on delete cascade,
  irrigation_type            text not null default '',
  soil_texture               text not null default '',
  soil_moisture              text not null default '',
  manure_present             boolean not null default false,
  manure_origin              text not null default '',
  organic_residues           boolean not null default false,
  decomposing_plant_material boolean not null default false,
  grove_maintenance          text not null default '',
  sanitation_practices       text not null default '',
  offshoot_origin            text not null default '',
  planting_material_source   text not null default '',
  created_at                 timestamptz not null default now()
);
create index environmental_variables_visit_idx on public.environmental_variables (visit_id);

-- Photograph metadata; files live in the private storage bucket below.
create table public.photographs (
  id                uuid primary key default gen_random_uuid(),
  farm_id           uuid references public.farms (id),
  visit_id          uuid references public.visits (id),
  storage_path      text not null unique,  -- bucket key, never a public URL
  original_filename text not null default '',
  caption           text not null default '',
  taken_at          timestamptz,
  uploaded_by       uuid references public.profiles (id),
  created_at        timestamptz not null default now(),
  constraint photographs_linked check (farm_id is not null or visit_id is not null)
);
create index photographs_visit_idx on public.photographs (visit_id);
create index photographs_farm_idx on public.photographs (farm_id);

-- ---------------------------------------------------------------------------
-- Verification (append-only history; original submission never overwritten)
-- ---------------------------------------------------------------------------

create table public.verification_records (
  id                        uuid primary key default gen_random_uuid(),
  visit_id                  uuid not null references public.visits (id),
  verifier_id               uuid not null references public.profiles (id),
  verifier_name             text not null default '',
  resulting_status          public.evidence_status not null,
  identification_method     public.identification_method not null default 'not_identified',
  identification_confidence public.identification_confidence,
  evidence_basis            text not null check (btrim(evidence_basis) <> ''),
  verified_at               timestamptz not null default now(),
  constraint verification_confirm_needs_method check (
    resulting_status <> 'confirmed'
    or identification_method in (
      'adult_fore_tibia_morphology', 'adult_photo_review',
      'rearing_to_adult', 'coi_barcoding')
  ),
  constraint verification_confirm_needs_confidence check (
    resulting_status <> 'confirmed' or identification_confidence is not null
  )
);
create index verification_visit_idx on public.verification_records (visit_id, verified_at);
comment on table public.verification_records is
  'A visit reaches CONFIRMED only through a row here: verifier (never the '
  'submitter), allowed method, confidence and written basis. Append-only.';

-- ---------------------------------------------------------------------------
-- Shared trigger helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger farms_touch before update on public.farms
  for each row execute function public.touch_updated_at();
create trigger visits_touch before update on public.visits
  for each row execute function public.touch_updated_at();

-- Geometry is always derived from the recorded latitude/longitude.
create or replace function public.sync_geom_from_latlng()
returns trigger language plpgsql as $$
begin
  if new.latitude is null or new.longitude is null then
    new.geom := null;
  else
    new.geom := extensions.st_setsrid(
      extensions.st_makepoint(new.longitude, new.latitude), 4326);
  end if;
  return new;
end;
$$;

create trigger farms_sync_geom before insert or update of latitude, longitude
  on public.farms for each row execute function public.sync_geom_from_latlng();
create trigger visits_sync_geom before insert or update of latitude, longitude
  on public.visits for each row execute function public.sync_geom_from_latlng();

-- Stamp creator from the verified session; a client cannot forge authorship.
create or replace function public.stamp_created_by()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger farms_stamp_creator before insert on public.farms
  for each row execute function public.stamp_created_by();

-- Visit insert: creator/observer from session, current = submitted status.
create or replace function public.guard_visit_insert()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
    new.observer_id := auth.uid();
  end if;
  if new.submitted_status = 'confirmed' then
    raise exception 'A submission can never be confirmed; confirmation requires verification.';
  end if;
  new.current_status := new.submitted_status;
  return new;
end;
$$;

create trigger visits_guard_insert before insert on public.visits
  for each row execute function public.guard_visit_insert();

-- Visit update: submission provenance immutable; current_status may change
-- ONLY from the verification trigger (which sets a transaction-local flag).
create or replace function public.guard_visit_update()
returns trigger language plpgsql as $$
begin
  if new.submitted_status is distinct from old.submitted_status then
    raise exception 'submitted_status is immutable (original submission is preserved).';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable.';
  end if;
  if new.current_status is distinct from old.current_status
     and coalesce(current_setting('orycteswatch.verifying', true), '') <> 'on' then
    raise exception 'current_status changes only through a verification record.';
  end if;
  return new;
end;
$$;

create trigger visits_guard_update before update on public.visits
  for each row execute function public.guard_visit_update();

-- Evidence submission is immutable; corrections are new records.
create or replace function public.forbid_change()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only; corrections are new records, history is preserved.', tg_table_name;
end;
$$;

create trigger pest_evidence_immutable before update or delete on public.pest_evidence
  for each row execute function public.forbid_change();
create trigger verification_immutable before update or delete on public.verification_records
  for each row execute function public.forbid_change();

-- Only an admin (or direct SQL / service role, auth.uid() null) may change
-- roles or deactivate accounts. Nobody can promote themselves.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor_role public.app_role;
begin
  if auth.uid() is not null
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    select role into actor_role from public.profiles where id = auth.uid();
    if actor_role is distinct from 'admin' then
      raise exception 'Only an admin can change roles.';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- Verification guard + status propagation
-- ---------------------------------------------------------------------------

create or replace function public.guard_verification_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v public.visits%rowtype;
  e public.pest_evidence%rowtype;
begin
  select * into v from public.visits where id = new.visit_id;
  if not found then
    raise exception 'Visit % does not exist.', new.visit_id;
  end if;

  -- Verifier identity comes from the session, never from client input.
  if auth.uid() is not null then
    new.verifier_id := auth.uid();
  end if;
  if new.verifier_id = v.created_by then
    raise exception 'Nobody can verify their own submission.';
  end if;
  if btrim(new.evidence_basis) = '' then
    raise exception 'A written evidence basis is required.';
  end if;

  if new.resulting_status = 'confirmed' then
    if new.identification_method not in (
      'adult_fore_tibia_morphology', 'adult_photo_review',
      'rearing_to_adult', 'coi_barcoding') then
      raise exception 'Confirmation requires adult fore-tibia morphology/photo, rearing to adult, or COI.';
    end if;
    if new.identification_confidence is null then
      raise exception 'Identification confidence is required to confirm.';
    end if;
    select * into e from public.pest_evidence
      where visit_id = new.visit_id order by created_at limit 1;
    if not found or not (e.adult_observed or e.larva_observed or e.pupa_observed) then
      raise exception 'Farmer report, galleries or damage signs alone can never confirm species presence.';
    end if;
    if new.identification_method in ('adult_fore_tibia_morphology', 'adult_photo_review')
       and not e.adult_observed then
      raise exception 'Adult morphology/photo confirmation requires an adult specimen or photo.';
    end if;
    if e.larva_observed and not e.adult_observed and not e.pupa_observed
       and new.identification_method not in ('rearing_to_adult', 'coi_barcoding') then
      raise exception 'Larva-only evidence cannot confirm: larvae are not separable from O. elegans. Rear to adult or use COI.';
    end if;
  end if;
  return new;
end;
$$;

create trigger verification_guard before insert on public.verification_records
  for each row execute function public.guard_verification_insert();

create or replace function public.apply_verification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('orycteswatch.verifying', 'on', true);
  update public.visits set current_status = new.resulting_status where id = new.visit_id;
  perform set_config('orycteswatch.verifying', '', true);
  return new;
end;
$$;

create trigger verification_apply after insert on public.verification_records
  for each row execute function public.apply_verification();

-- ---------------------------------------------------------------------------
-- Role helpers for RLS (security definer: no policy recursion)
-- ---------------------------------------------------------------------------

create or replace function public.current_role()
returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active;
$$;

create or replace function public.has_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() = any (roles), false);
$$;

-- Can the session read this visit (and its child rows / photos)?
create or replace function public.can_read_visit(p_visit_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin', 'researcher', 'reviewer')
      or exists (select 1 from public.visits v
                 where v.id = p_visit_id and v.created_by = auth.uid()
                   and public.current_role() is not null);
$$;

-- Can the session add child rows / photos to this visit?
create or replace function public.can_write_visit(p_visit_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin', 'researcher')
      or exists (select 1 from public.visits v
                 where v.id = p_visit_id and v.created_by = auth.uid()
                   and public.has_role('field_technician'));
$$;

create or replace function public.can_read_farm(p_farm_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin', 'researcher', 'reviewer')
      or exists (select 1 from public.farms f
                 where f.id = p_farm_id and f.created_by = auth.uid()
                   and public.current_role() is not null);
$$;

-- Storage paths are "<visit_id>/<file>"; parse safely for storage policies.
create or replace function public.visit_id_from_storage_path(p_name text)
returns uuid
language sql immutable as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then split_part(p_name, '/', 1)::uuid
    else null
  end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles              enable row level security;
alter table public.farms                 enable row level security;
alter table public.visits                enable row level security;
alter table public.palm_observations     enable row level security;
alter table public.pest_evidence         enable row level security;
alter table public.environmental_variables enable row level security;
alter table public.photographs           enable row level security;
alter table public.verification_records  enable row level security;

-- Profiles: read own (admin reads all); update own display name (admin any,
-- role changes additionally guarded by trigger). No insert/delete via API:
-- profiles are created by the auth trigger only.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role('admin'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_role('admin'))
  with check (id = auth.uid() or public.has_role('admin'));

-- Farms: admin/researcher/reviewer read all; technician reads own.
-- Create: admin/researcher/technician. Edit: admin/researcher any,
-- technician own. Delete: admin only (archiving is the normal path).
create policy farms_select on public.farms for select to authenticated
  using (public.has_role('admin', 'researcher', 'reviewer')
         or (created_by = auth.uid() and public.current_role() is not null));
create policy farms_insert on public.farms for insert to authenticated
  with check (public.has_role('admin', 'researcher', 'field_technician'));
create policy farms_update on public.farms for update to authenticated
  using (public.has_role('admin', 'researcher')
         or (created_by = auth.uid() and public.has_role('field_technician')))
  with check (public.has_role('admin', 'researcher')
         or (created_by = auth.uid() and public.has_role('field_technician')));
create policy farms_delete on public.farms for delete to authenticated
  using (public.has_role('admin'));

-- Visits: same read model (reviewer sees the evidence queue). Create:
-- admin/researcher/technician. Edit: admin/researcher any, technician own
-- (status fields are trigger-protected). Delete: admin only.
create policy visits_select on public.visits for select to authenticated
  using (public.has_role('admin', 'researcher', 'reviewer')
         or (created_by = auth.uid() and public.current_role() is not null));
create policy visits_insert on public.visits for insert to authenticated
  with check (public.has_role('admin', 'researcher', 'field_technician'));
create policy visits_update on public.visits for update to authenticated
  using (public.has_role('admin', 'researcher')
         or (created_by = auth.uid() and public.has_role('field_technician')))
  with check (public.has_role('admin', 'researcher')
         or (created_by = auth.uid() and public.has_role('field_technician')));
create policy visits_delete on public.visits for delete to authenticated
  using (public.has_role('admin'));

-- Child rows follow their visit.
create policy palm_obs_select on public.palm_observations for select to authenticated
  using (public.can_read_visit(visit_id));
create policy palm_obs_insert on public.palm_observations for insert to authenticated
  with check (public.can_write_visit(visit_id));
create policy palm_obs_update on public.palm_observations for update to authenticated
  using (public.can_write_visit(visit_id)) with check (public.can_write_visit(visit_id));
create policy palm_obs_delete on public.palm_observations for delete to authenticated
  using (public.has_role('admin'));

create policy pest_evidence_select on public.pest_evidence for select to authenticated
  using (public.can_read_visit(visit_id));
create policy pest_evidence_insert on public.pest_evidence for insert to authenticated
  with check (public.can_write_visit(visit_id));
-- No update/delete policies: evidence submission is immutable.

create policy env_vars_select on public.environmental_variables for select to authenticated
  using (public.can_read_visit(visit_id));
create policy env_vars_insert on public.environmental_variables for insert to authenticated
  with check (public.can_write_visit(visit_id));
create policy env_vars_update on public.environmental_variables for update to authenticated
  using (public.can_write_visit(visit_id)) with check (public.can_write_visit(visit_id));
create policy env_vars_delete on public.environmental_variables for delete to authenticated
  using (public.has_role('admin'));

-- Photograph metadata follows visit (or farm) access.
create policy photographs_select on public.photographs for select to authenticated
  using ((visit_id is not null and public.can_read_visit(visit_id))
         or (farm_id is not null and public.can_read_farm(farm_id)));
create policy photographs_insert on public.photographs for insert to authenticated
  with check ((visit_id is not null and public.can_write_visit(visit_id))
              or (farm_id is not null and public.has_role('admin', 'researcher', 'field_technician')));
create policy photographs_delete on public.photographs for delete to authenticated
  using (public.has_role('admin') or uploaded_by = auth.uid());

-- Verification: read by admin/researcher/reviewer and the visit submitter;
-- insert ONLY admin/reviewer and never on own submission (trigger repeats
-- the own-submission check). No update/delete: append-only history.
create policy verification_select on public.verification_records for select to authenticated
  using (public.has_role('admin', 'researcher', 'reviewer')
         or public.can_read_visit(visit_id));
create policy verification_insert on public.verification_records for insert to authenticated
  with check (public.has_role('admin', 'reviewer')
              and not exists (select 1 from public.visits v
                              where v.id = visit_id and v.created_by = auth.uid()));

-- ---------------------------------------------------------------------------
-- Public aggregate views (the ONLY thing anon can read)
-- Owner-run views over RLS tables: counts only, no coordinates, no codes,
-- no personal data. Commune level is the finest public geography.
-- ---------------------------------------------------------------------------

create view public.public_field_aggregates
with (security_barrier = true) as
select
  (select count(*) from public.farms where not archived)              as farms_registered,
  (select count(distinct farm_id) from public.visits)                 as farms_surveyed,
  (select count(*) from public.visits)                                as field_visits,
  (select coalesce(sum(palms_inspected), 0) from public.visits)       as palms_inspected,
  (select count(distinct farm_id) from public.visits
    where current_status = 'confirmed')                               as confirmed_farms,
  (select count(*) from public.visits where current_status = 'confirmed')    as confirmed_visits,
  (select count(*) from public.visits where current_status = 'suspected')    as suspected_visits,
  (select count(*) from public.visits where current_status = 'not_detected') as not_detected_visits,
  (select count(*) from public.visits where current_status = 'uncertain')    as uncertain_visits;

create view public.public_commune_aggregates
with (security_barrier = true) as
select
  f.municipality,
  count(distinct f.id) filter (where not f.archived)                  as farms_registered,
  count(distinct v.farm_id)                                           as farms_surveyed,
  count(v.id)                                                         as field_visits,
  coalesce(sum(v.palms_inspected), 0)                                 as palms_inspected,
  count(distinct v.farm_id) filter (where v.current_status = 'confirmed') as confirmed_farms,
  count(v.id) filter (where v.current_status = 'confirmed')           as confirmed_visits,
  count(v.id) filter (where v.current_status = 'suspected')           as suspected_visits,
  count(v.id) filter (where v.current_status = 'not_detected')        as not_detected_visits,
  count(v.id) filter (where v.current_status = 'uncertain')           as uncertain_visits
from public.farms f
left join public.visits v on v.farm_id = f.id
group by f.municipality;

-- ---------------------------------------------------------------------------
-- Private photo bucket + storage policies (signed URLs only)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('evidence-photos', 'evidence-photos', false)
on conflict (id) do update set public = false;

create policy evidence_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'evidence-photos'
         and public.can_read_visit(public.visit_id_from_storage_path(name)));
create policy evidence_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence-photos'
              and public.can_write_visit(public.visit_id_from_storage_path(name)));
create policy evidence_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'evidence-photos'
         and (public.has_role('admin') or owner = auth.uid()));
-- No update policy and no anon policy: photos are never public.

-- ---------------------------------------------------------------------------
-- Grants: anon gets the aggregate views and nothing else.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on
  public.profiles, public.farms, public.visits, public.palm_observations,
  public.pest_evidence, public.environmental_variables, public.photographs,
  public.verification_records
  to authenticated;
grant select on public.public_field_aggregates, public.public_commune_aggregates
  to anon, authenticated;
grant execute on function public.current_role(), public.has_role(public.app_role[]),
  public.can_read_visit(uuid), public.can_write_visit(uuid),
  public.can_read_farm(uuid), public.visit_id_from_storage_path(text)
  to anon, authenticated;

commit;
