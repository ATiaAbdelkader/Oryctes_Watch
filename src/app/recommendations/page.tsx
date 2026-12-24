"use client";
import { useApp } from "@/components/AppShell";
import { Card, PageTitle, PublicGate, SeasonStrip } from "@/components/ui";
import { SEASON } from "@/lib/season";
import { useFieldData } from "@/lib/store";

export default function RecommendationsPage() {
  const { t, role } = useApp();
  const { farms, visits, loaded } = useFieldData();
  if (role === "public") return <><PageTitle title={t.recommendations} /><PublicGate /></>;
  const code = (id: string) => farms.find((f) => f.id === id)?.code ?? id;
  const recs: { title: string; reason: string }[] = [];

  for (const v of visits.filter((x) => x.currentStatus === "suspected" && x.verifications.length === 0))
    recs.push({ title: `Verify suspected evidence — ${code(v.farmId)} (${v.date})`, reason: "Suspected evidence was recorded and has not yet been verified. Confirmation requires adult morphology/photo, rearing, or COI." });
  for (const v of visits.filter((x) => x.currentStatus === "confirmed"))
    recs.push({ title: `Follow-up inspection — ${code(v.farmId)}`, reason: `Confirmed observation on ${v.date}. Re-inspect neighbouring palms and trace offshoot/manure origins${v.offshootOrigin ? ` (offshoot origin recorded: ${v.offshootOrigin})` : ""}.` });
  for (const f of farms.filter((x) => !x.archived && !visits.some((v) => v.farmId === x.id)))
    recs.push({ title: `First survey — ${f.code} (${f.municipality})`, reason: "Registered but never surveyed: insufficient survey coverage. Absence of a record is no information, not pest-free." });
  for (const v of visits.filter((x) => x.currentStatus === "uncertain"))
    recs.push({ title: `Revisit to assess — ${code(v.farmId)} (${v.date})`, reason: "Visit was uncertain/not assessed; inspection effort or evidence was insufficient to classify." });

  return (
    <>
      <PageTitle title={t.recommendations}>
        <p>Rule-based field actions, each with its reason. No treatment recommendations are generated without reliable evidence and scientific guidance.</p>
      </PageTitle>
      <Card className="mb-4">
        <h2 className="mb-2 font-bold">Seasonal timing</h2>
        <SeasonStrip />
        <ul className="mt-3 space-y-1 text-sm">
          {SEASON.map((s) => <li key={s.months}><strong>{s.months} — {s.label}:</strong> {s.action}</li>)}
        </ul>
      </Card>
      {loaded && recs.length === 0 && (
        <Card className="border-dashed"><p className="text-sm text-slate-600">No recommendations yet — register farms and record visits, and reasoned actions will appear here. Border communes (Taleb Larbi, Douar El Ma, Ben Guecha) and market/offshoot movement nodes are literature-based surveillance priorities.</p></Card>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {recs.map((r, i) => (
          <Card key={i}><p className="font-bold">{r.title}</p><p className="mt-1 text-sm text-slate-600">{r.reason}</p></Card>
        ))}
      </div>
    </>
  );
}
