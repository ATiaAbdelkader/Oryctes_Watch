import type { EvidenceStatus, IdentificationMethod, PestEvidence, Visit } from "./types";

/** Submission can NEVER derive confirmed. Farmer report / damage alone = suspected. */
export function deriveSubmittedStatus(evidence: PestEvidence, palmsInspected: number): Exclude<EvidenceStatus, "confirmed"> {
  const any = evidence.adult || evidence.larva || evidence.pupa || evidence.galleries || evidence.characteristicDamage || evidence.farmerReport;
  if (any) return "suspected";
  if (palmsInspected > 0) return "not_detected";
  return "uncertain";
}

export const CONFIRMATION_METHODS: IdentificationMethod[] = [
  "adult_fore_tibia_morphology", "adult_photo_review", "rearing_to_adult", "coi_barcoding",
];

export interface ConfirmationCheck { ok: boolean; reasons: string[] }

/**
 * Confirmation guard (mirrors db/schema.sql): requires verifier, written basis,
 * confidence, an allowed identification method, and actual life-stage evidence.
 * Larvae cannot be separated from O. elegans, so larva-only evidence can only
 * confirm via rearing to adult or COI — never by larval morphology alone.
 */
export function checkConfirmation(
  visit: Pick<Visit, "evidence">,
  input: { verifier: string; method: string; confidence: string; basis: string },
): ConfirmationCheck {
  const reasons: string[] = [];
  const e = visit.evidence;
  if (!input.verifier.trim()) reasons.push("Verifier is required.");
  if (!input.basis.trim()) reasons.push("Written basis is required.");
  if (!["high", "medium", "low"].includes(input.confidence)) reasons.push("Identification confidence is required.");
  if (!CONFIRMATION_METHODS.includes(input.method as IdentificationMethod))
    reasons.push("Identification method must be adult fore-tibia morphology/photo, rearing to adult, or COI barcoding.");
  if (!e.adult && !e.larva && !e.pupa)
    reasons.push("Farmer report, galleries or damage signs alone can never confirm species presence.");
  if ((input.method === "adult_fore_tibia_morphology" || input.method === "adult_photo_review") && !e.adult)
    reasons.push("Adult morphology/photo confirmation requires an adult specimen or photo.");
  if (e.larva && !e.adult && !e.pupa && input.method !== "rearing_to_adult" && input.method !== "coi_barcoding")
    reasons.push("Larva-only evidence cannot confirm: larvae are not separable from O. elegans. Rear to adult or use COI.");
  return { ok: reasons.length === 0, reasons };
}

export const RISK_MINIMA = { verifiedVisits: 30, confirmed: 10, notDetected: 10, gpsSurveyedFarms: 10 } as const;

export function riskReadiness(visits: Visit[]) {
  const confirmed = visits.filter((v) => v.currentStatus === "confirmed").length;
  const notDetected = visits.filter((v) => v.currentStatus === "not_detected").length;
  const verified = visits.filter((v) => v.verifications.length > 0).length;
  return {
    confirmed, notDetected, verified,
    ready: verified >= RISK_MINIMA.verifiedVisits && confirmed >= RISK_MINIMA.confirmed && notDetected >= RISK_MINIMA.notDetected,
  };
}
