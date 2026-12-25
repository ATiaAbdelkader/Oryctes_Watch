"use client";
import { useState } from "react";
import { useApp } from "@/components/AppShell";
import { Card, Field, PageTitle, PublicGate, StatusBadge, inputCls } from "@/components/ui";
import { checkConfirmation } from "@/lib/evidence";
import { uid, useFieldData } from "@/lib/store";
import { canVerify } from "@/lib/permissions";
import type { EvidenceStatus } from "@/lib/types";

const METHODS = [
  ["adult_fore_tibia_morphology", "Adult fore-tibia morphology"],
  ["adult_photo_review", "Adult photo review"],
  ["rearing_to_adult", "Rearing to adult"],
  ["coi_barcoding", "COI barcoding"],
] as const;

export default function VerificationPage() {
  const { t, role, backend, userId, email, displayName } = useApp();
  const { farms, visits, addVerification, loaded } = useFieldData();
  const [selected, setSelected] = useState("");
  const [verifier, setVerifier] = useState("");
  const [method, setMethod] = useState("");
  const [confidence, setConfidence] = useState("");
  const [basis, setBasis] = useState("");
  const [result, setResult] = useState<EvidenceStatus>("suspected");
  const [message, setMessage] = useState("");

  if (role === "public") return <><PageTitle title={t.verification} /><PublicGate /></>;
  const visit = visits.find((v) => v.id === selected);
  const farmCode = (id: string) => farms.find((f) => f.id === id)?.code ?? id;
  const canReview = canVerify(role, { userId, submittedBy: visit?.createdBy });
  const verifierName = backend ? (displayName || email || "") : verifier;

  const apply = async () => {
    if (!visit) return setMessage("Select a visit first.");
    if (!canReview) return setMessage("Only admin/reviewer can verify, and nobody verifies their own submission (enforced by database policies).");
    if (result === "confirmed") {
      const check = checkConfirmation(visit, { verifier: verifierName, method, confidence, basis });
      if (!check.ok) return setMessage(`Confirmation blocked: ${check.reasons.join(" ")}`);
    } else if (!verifierName.trim() || !basis.trim()) {
      return setMessage("Verifier and written basis are required for every verification decision.");
    }
    const record = {
      id: uid(), verifier: verifierName.trim(), date: new Date().toISOString().slice(0, 10),
      result, method: method as never, confidence: confidence as never, basis: basis.trim(),
    };
    try {
      await addVerification(visit, record);
      setMessage(`Visit ${farmCode(visit.farmId)} ${visit.date} is now ${result.replace("_", " ")}. Original submission and history are preserved.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Saving verification failed.");
    }
  };

  return (
    <>
      <PageTitle title={t.verification}>
        <p>Confirmation requires qualified verification: adult fore-tibia morphology/photo, rearing to adult, or COI — larvae alone cannot separate <em>O. agamemnon</em> from <em>O. elegans</em>.</p>
      </PageTitle>
      {loaded && visits.length === 0 && <Card className="mb-4 border-dashed"><p className="text-sm text-slate-600">{t.noRecords}</p></Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {visits.map((v) => (
          <Card key={v.id} className={selected === v.id ? "ring-2 ring-emerald-700" : ""}>
            <button className="w-full text-left" onClick={() => setSelected(v.id)}>
              <p className="font-bold">{farmCode(v.farmId)} · {v.date}</p>
              <p className="text-sm text-slate-600">
                Observer {v.observer} · {v.palmsInspected} palms · evidence:
                {Object.entries(v.evidence).filter(([, on]) => on).map(([k]) => ` ${k}`).join(",") || " none"}
              </p>
              <p className="mt-1 flex gap-2 text-xs">Submitted <StatusBadge status={v.submittedStatus} /> Current <StatusBadge status={v.currentStatus} /></p>
              {v.verifications.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {v.verifications.map((x) => <li key={x.id}>{x.date} — {x.verifier}: {x.result} ({x.method || "no method"}, {x.confidence || "—"}) — {x.basis}</li>)}
                </ul>
              )}
            </button>
          </Card>
        ))}
      </div>
      {visits.length > 0 && (
        <Card className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Verifier *">{backend
              ? <input className={inputCls} value={verifierName} readOnly aria-readonly="true" />
              : <input className={inputCls} value={verifier} onChange={(e) => setVerifier(e.target.value)} />}</Field>
            <Field label="Result">
              <select className={inputCls} value={result} onChange={(e) => setResult(e.target.value as EvidenceStatus)}>
                <option value="confirmed">Confirmed</option><option value="suspected">Suspected</option>
                <option value="not_detected">Not detected during visit</option><option value="uncertain">Uncertain / not assessed</option>
              </select>
            </Field>
            <Field label="Identification method (required to confirm)">
              <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="">Select method…</option>
                {METHODS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </Field>
            <Field label="Identification confidence">
              <select className={inputCls} value={confidence} onChange={(e) => setConfidence(e.target.value)}>
                <option value="">Select…</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
              </select>
            </Field>
            <Field label="Written basis *"><input className={inputCls} value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="Evidence examined and why" /></Field>
            <div className="flex items-end"><button onClick={apply} className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white">Apply verification</button></div>
          </div>
          {message && <p className="mt-3 text-sm font-medium" role="status">{message}</p>}
        </Card>
      )}
    </>
  );
}
