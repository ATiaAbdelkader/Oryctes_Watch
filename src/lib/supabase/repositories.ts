"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Farm, PublicAggregates, Verification, Visit } from "../types";
import { PHOTO_BUCKET } from "./config";

/**
 * Supabase-backed data access. Every query runs as the signed-in user with
 * the anon key, so Row Level Security (supabase/migrations/) decides what
 * is visible/writable — this code cannot widen access. Geometry is derived
 * in the database from recorded latitude/longitude; coordinates are never
 * estimated here either.
 */

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);
const bool = (v: unknown): boolean => v === true;

function farmFromRow(r: Row): Farm {
  return {
    id: str(r.id), code: str(r.farm_code), municipality: str(r.municipality),
    locality: str(r.locality), latitude: num(r.latitude), longitude: num(r.longitude),
    gpsAccuracyM: num(r.gps_accuracy_m), areaHa: num(r.area_ha), palmCount: num(r.palm_count),
    varieties: str(r.palm_varieties), irrigation: str(r.irrigation_system),
    management: str(r.grove_management), residueManagement: str(r.organic_residue_management),
    offshootOrigin: str(r.offshoot_origin), plantingMaterialSource: str(r.planting_material_source),
    manureOrigin: str(r.manure_origin), registeredOn: str(r.registered_on),
    notes: str(r.notes), archived: bool(r.archived),
    createdBy: (r.created_by as string | null) ?? null,
  };
}

function farmToRow(f: Farm): Row {
  return {
    farm_code: f.code, municipality: f.municipality, locality: f.locality,
    latitude: f.latitude, longitude: f.longitude, gps_accuracy_m: f.gpsAccuracyM,
    area_ha: f.areaHa, palm_count: f.palmCount, palm_varieties: f.varieties,
    irrigation_system: f.irrigation, grove_management: f.management,
    organic_residue_management: f.residueManagement, offshoot_origin: f.offshootOrigin,
    planting_material_source: f.plantingMaterialSource, manure_origin: f.manureOrigin,
    registered_on: f.registeredOn, notes: f.notes, archived: f.archived,
  };
}

const first = (v: unknown): Row => (Array.isArray(v) && v.length ? (v[0] as Row) : {});

function visitFromRow(r: Row): Visit {
  const palm = first(r.palm_observations);
  const ev = first(r.pest_evidence);
  const env = first(r.environmental_variables);
  const photos = Array.isArray(r.photographs) ? (r.photographs as Row[]) : [];
  const verifications = (Array.isArray(r.verification_records)
    ? (r.verification_records as Row[]) : [])
    .slice()
    .sort((a, b) => str(a.verified_at).localeCompare(str(b.verified_at)))
    .map((x): Verification => ({
      id: str(x.id), verifier: str(x.verifier_name) || "Reviewer",
      date: str(x.verified_at).slice(0, 10),
      result: x.resulting_status as Verification["result"],
      method: (str(x.identification_method) === "not_identified"
        ? "" : str(x.identification_method)) as Verification["method"],
      confidence: (x.identification_confidence ?? "") as Verification["confidence"],
      basis: str(x.evidence_basis),
      verifierId: (x.verifier_id as string | null) ?? null,
    }));
  return {
    id: str(r.id), farmId: str(r.farm_id), date: str(r.visit_date),
    observer: str(r.observer_name), durationMin: num(r.inspection_minutes),
    palmsInspected: num(r.palms_inspected) ?? 0,
    palmId: str(palm.palm_code), palmVariety: str(palm.variety),
    palmAgeYears: num(palm.estimated_age_years), palmCondition: str(palm.condition),
    visibleDamage: str(palm.visible_damage),
    irrigationType: str(env.irrigation_type), soilTexture: str(env.soil_texture),
    soilMoisture: str(env.soil_moisture), manurePresent: bool(env.manure_present),
    organicResidues: bool(env.organic_residues),
    decomposingMaterial: bool(env.decomposing_plant_material),
    groveMaintenance: str(env.grove_maintenance), sanitation: str(env.sanitation_practices),
    offshootOrigin: str(env.offshoot_origin),
    plantingMaterialSource: str(env.planting_material_source),
    manureOrigin: str(env.manure_origin),
    evidence: {
      adult: bool(ev.adult_observed), larva: bool(ev.larva_observed),
      pupa: bool(ev.pupa_observed), galleries: bool(ev.galleries_observed),
      characteristicDamage: bool(ev.characteristic_damage),
      farmerReport: bool(ev.farmer_report),
    },
    photoNames: photos.map((p) => str(p.original_filename) || str(p.storage_path)),
    photoPaths: photos.map((p) => str(p.storage_path)),
    createdBy: (r.created_by as string | null) ?? null,
    submittedStatus: r.submitted_status as Visit["submittedStatus"],
    currentStatus: r.current_status as Visit["currentStatus"],
    verifications,
  };
}

const VISIT_SELECT =
  "*, palm_observations(*), pest_evidence(*), environmental_variables(*), " +
  "photographs(*), verification_records(*)";

function fail(action: string, error: { message: string } | null): void {
  if (error) throw new Error(`${action}: ${error.message}`);
}

export class SupabaseFarmRepository {
  constructor(private supabase: SupabaseClient) {}

  async list(): Promise<Farm[]> {
    const { data, error } = await this.supabase
      .from("farms").select("*").order("registered_on", { ascending: true });
    fail("Loading farms", error);
    return (data ?? []).map((r) => farmFromRow(r as Row));
  }

  async create(farm: Farm): Promise<Farm> {
    const { data, error } = await this.supabase
      .from("farms").insert(farmToRow(farm)).select("*").single();
    fail("Registering farm", error);
    return farmFromRow(data as Row);
  }

  async update(farm: Farm): Promise<Farm> {
    const { data, error } = await this.supabase
      .from("farms").update(farmToRow(farm)).eq("id", farm.id).select("*").single();
    fail("Updating farm", error);
    return farmFromRow(data as Row);
  }
}

export class SupabaseVisitRepository {
  constructor(private supabase: SupabaseClient) {}

  async list(): Promise<Visit[]> {
    const { data, error } = await this.supabase
      .from("visits").select(VISIT_SELECT).order("visit_date", { ascending: true });
    fail("Loading visits", error);
    return (data ?? []).map((r) => visitFromRow(r as unknown as Row));
  }

  /**
   * Insert visit + palm/evidence/environment child rows, then upload photos
   * to the private bucket under "<visit_id>/<file>" and record metadata.
   * submitted_status comes from deriveSubmittedStatus (never confirmed);
   * the database re-checks every safeguard regardless of this client.
   */
  async create(visit: Visit, photoFiles: File[] = []): Promise<Visit> {
    const sb = this.supabase;
    const { data, error } = await sb.from("visits").insert({
      client_submission_id: visit.id,
      farm_id: visit.farmId, visit_date: visit.date, observer_name: visit.observer,
      inspection_minutes: visit.durationMin, palms_inspected: visit.palmsInspected,
      submitted_status: visit.submittedStatus,
    }).select("*").single();
    fail("Saving visit", error);
    const visitId = str((data as Row).id);

    const { data: palm, error: palmError } = await sb.from("palm_observations").insert({
      visit_id: visitId, palm_code: visit.palmId, variety: visit.palmVariety,
      estimated_age_years: visit.palmAgeYears, condition: visit.palmCondition,
      visible_damage: visit.visibleDamage,
    }).select("id").single();
    fail("Saving palm observation", palmError);

    const { error: evError } = await sb.from("pest_evidence").insert({
      visit_id: visitId, palm_observation_id: (palm as Row).id,
      adult_observed: visit.evidence.adult, larva_observed: visit.evidence.larva,
      pupa_observed: visit.evidence.pupa, galleries_observed: visit.evidence.galleries,
      characteristic_damage: visit.evidence.characteristicDamage,
      farmer_report: visit.evidence.farmerReport,
    });
    fail("Saving pest evidence", evError);

    const { error: envError } = await sb.from("environmental_variables").insert({
      visit_id: visitId, irrigation_type: visit.irrigationType,
      soil_texture: visit.soilTexture, soil_moisture: visit.soilMoisture,
      manure_present: visit.manurePresent, manure_origin: visit.manureOrigin,
      organic_residues: visit.organicResidues,
      decomposing_plant_material: visit.decomposingMaterial,
      grove_maintenance: visit.groveMaintenance, sanitation_practices: visit.sanitation,
      offshoot_origin: visit.offshootOrigin,
      planting_material_source: visit.plantingMaterialSource,
    });
    fail("Saving ecological variables", envError);

    const photoNames: string[] = [];
    const photoPaths: string[] = [];
    for (const file of photoFiles) {
      const safe = file.name.replace(/[^\w.-]+/g, "_");
      const path = `${visitId}/${crypto.randomUUID()}-${safe}`;
      const { error: upError } = await sb.storage.from(PHOTO_BUCKET)
        .upload(path, file, { contentType: file.type || undefined });
      fail(`Uploading photo ${file.name} (visit itself was saved)`, upError);
      const { error: metaError } = await sb.from("photographs").insert({
        visit_id: visitId, farm_id: visit.farmId, storage_path: path,
        original_filename: file.name,
      });
      fail(`Recording photo ${file.name} (visit itself was saved)`, metaError);
      photoNames.push(file.name);
      photoPaths.push(path);
    }

    return { ...visit, id: visitId, photoNames, photoPaths, currentStatus: visit.submittedStatus };
  }

  /**
   * Append a verification record. The database stamps verifier_id from the
   * session, rejects own-submission verification and every confirmation
   * that breaks the evidence rules, then propagates current_status.
   */
  async addVerification(visit: Visit, v: Verification): Promise<void> {
    const { error } = await this.supabase.from("verification_records").insert({
      visit_id: visit.id,
      verifier_name: v.verifier,
      resulting_status: v.result,
      identification_method: v.method || "not_identified",
      identification_confidence: v.confidence || null,
      evidence_basis: v.basis,
    });
    fail("Saving verification", error);
  }

  /** Short-lived signed URL for a private evidence photo. */
  async signedPhotoUrl(path: string): Promise<string | null> {
    const { data, error } = await this.supabase.storage
      .from(PHOTO_BUCKET).createSignedUrl(path, 3600);
    return error ? null : data.signedUrl;
  }
}

/** Counts-only aggregates for public/anon viewers (no coordinates). */
export async function fetchPublicAggregates(
  supabase: SupabaseClient,
): Promise<PublicAggregates | null> {
  const { data, error } = await supabase
    .from("public_field_aggregates").select("*").single();
  if (error || !data) return null;
  const r = data as Row;
  return {
    farmsRegistered: num(r.farms_registered) ?? 0,
    farmsSurveyed: num(r.farms_surveyed) ?? 0,
    fieldVisits: num(r.field_visits) ?? 0,
    palmsInspected: num(r.palms_inspected) ?? 0,
    confirmedFarms: num(r.confirmed_farms) ?? 0,
    confirmedVisits: num(r.confirmed_visits) ?? 0,
    suspectedVisits: num(r.suspected_visits) ?? 0,
    notDetectedVisits: num(r.not_detected_visits) ?? 0,
    uncertainVisits: num(r.uncertain_visits) ?? 0,
  };
}
