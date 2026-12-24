import { describe, expect, it } from "vitest";
import { checkConfirmation, deriveSubmittedStatus } from "./evidence";
import type { PestEvidence } from "./types";

const none: PestEvidence = { adult: false, larva: false, pupa: false, galleries: false, characteristicDamage: false, farmerReport: false };
const with_ = (p: Partial<PestEvidence>): PestEvidence => ({ ...none, ...p });
const good = { verifier: "Reviewer A", method: "coi_barcoding", confidence: "high", basis: "COI sequence matches subsp. arabicus reference." };

describe("deriveSubmittedStatus", () => {
  it("never derives confirmed, even with adult + larva", () => {
    expect(deriveSubmittedStatus(with_({ adult: true, larva: true }), 50)).toBe("suspected");
  });
  it("farmer report alone is suspected", () => {
    expect(deriveSubmittedStatus(with_({ farmerReport: true }), 50)).toBe("suspected");
  });
  it("damage alone is suspected", () => {
    expect(deriveSubmittedStatus(with_({ characteristicDamage: true, galleries: true }), 50)).toBe("suspected");
  });
  it("no evidence after inspecting palms is not_detected, never pest-free", () => {
    expect(deriveSubmittedStatus(none, 50)).toBe("not_detected");
  });
  it("no evidence and no inspection effort is uncertain", () => {
    expect(deriveSubmittedStatus(none, 0)).toBe("uncertain");
  });
});

describe("checkConfirmation", () => {
  it("blocks farmer-report-only confirmation", () => {
    const r = checkConfirmation({ evidence: with_({ farmerReport: true }) }, good);
    expect(r.ok).toBe(false);
  });
  it("blocks damage-only confirmation", () => {
    expect(checkConfirmation({ evidence: with_({ characteristicDamage: true }) }, good).ok).toBe(false);
  });
  it("blocks larva-only confirmation by adult morphology", () => {
    const r = checkConfirmation({ evidence: with_({ larva: true }) }, { ...good, method: "adult_photo_review" });
    expect(r.ok).toBe(false);
  });
  it("allows larva-only confirmation via COI with verifier, confidence and basis", () => {
    expect(checkConfirmation({ evidence: with_({ larva: true }) }, good).ok).toBe(true);
  });
  it("allows adult confirmation via fore-tibia morphology", () => {
    expect(checkConfirmation({ evidence: with_({ adult: true }) }, { ...good, method: "adult_fore_tibia_morphology" }).ok).toBe(true);
  });
  it("requires verifier, confidence and written basis", () => {
    expect(checkConfirmation({ evidence: with_({ adult: true }) }, { verifier: "", method: "coi_barcoding", confidence: "", basis: "" }).ok).toBe(false);
  });
});
