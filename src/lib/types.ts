export type EvidenceStatus = "confirmed" | "suspected" | "not_detected" | "uncertain";
export type Role = "admin" | "researcher" | "field_technician" | "reviewer" | "public";
export type IdentificationMethod = "adult_fore_tibia_morphology" | "adult_photo_review" | "rearing_to_adult" | "coi_barcoding";

export interface Farm {
  id: string; code: string; municipality: string; locality: string;
  latitude: number | null; longitude: number | null; gpsAccuracyM: number | null;
  areaHa: number | null; palmCount: number | null; varieties: string;
  irrigation: string; management: string; residueManagement: string;
  offshootOrigin: string; plantingMaterialSource: string; manureOrigin: string;
  registeredOn: string; notes: string; archived: boolean;
  /** Backend only: profile id of the creator (RLS ownership). */
  createdBy?: string | null;
}
export interface PestEvidence {
  adult: boolean; larva: boolean; pupa: boolean; galleries: boolean;
  characteristicDamage: boolean; farmerReport: boolean;
}
export interface Verification {
  id: string; verifier: string; date: string; result: EvidenceStatus;
  method: IdentificationMethod | ""; confidence: "high" | "medium" | "low" | "";
  basis: string;
  /** Backend only: verifier profile id. */
  verifierId?: string | null;
}
export interface Visit {
  id: string; farmId: string; date: string; observer: string;
  durationMin: number | null; palmsInspected: number;
  palmId: string; palmVariety: string; palmAgeYears: number | null;
  palmCondition: string; visibleDamage: string;
  irrigationType: string; soilTexture: string; soilMoisture: string;
  manurePresent: boolean; organicResidues: boolean; decomposingMaterial: boolean;
  groveMaintenance: string; sanitation: string;
  offshootOrigin: string; plantingMaterialSource: string; manureOrigin: string;
  evidence: PestEvidence; photoNames: string[];
  /** Backend only: private storage paths (signed URLs on demand). */
  photoPaths?: string[];
  /** Backend only: profile id of the submitter. */
  createdBy?: string | null;
  submittedStatus: Exclude<EvidenceStatus, "confirmed">;
  currentStatus: EvidenceStatus; verifications: Verification[];
}
export interface LiteratureData {
  timeline: Record<string, string>[];
  detectionSites: Record<string, string>[];
  communes: Record<string, string>[];
  markets: Record<string, string>[];
}

/** Public aggregate row (public_field_aggregates view): counts only. */
export interface PublicAggregates {
  farmsRegistered: number; farmsSurveyed: number; fieldVisits: number;
  palmsInspected: number; confirmedFarms: number;
  confirmedVisits: number; suspectedVisits: number;
  notDetectedVisits: number; uncertainVisits: number;
}
