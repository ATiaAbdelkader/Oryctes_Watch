"use client";
import { useState } from "react";
import { useApp } from "./AppShell";
import { Card, PageTitle, inputCls } from "./ui";
import { PATHWAY_RATINGS, WILAYA_STATUS } from "@/lib/season";
import type { LiteratureData } from "@/lib/types";

function SourceLink({ url, label }: { url: string; label: string }) {
  if (!url) return <span>{label}</span>;
  return <a className="text-emerald-800 underline" href={url} target="_blank" rel="noreferrer">{label}</a>;
}

export default function LiteratureClient({ literature }: { literature: LiteratureData }) {
  const { t } = useApp();
  const [query, setQuery] = useState("");
  const q = query.toLowerCase();
  const sites = literature.detectionSites.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  const statusCount = (s: string) => literature.communes.filter((c) => c.status_may_2024 === s).length;

  return (
    <>
      <PageTitle title={t.literature}>
        <p>Published evidence, separate from field records. Coordinates only where a source publishes them; verification flags travel with every record. Tolga/Biskra is unconfirmed and never plotted as confirmed.</p>
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Severe (May 2024)", statusCount("Severe")], ["Low (May 2024)", statusCount("Low")],
          ["Historical", literature.communes.filter((c) => c.record_status === "historical").length],
          ["No information", literature.communes.filter((c) => c.record_status === "no_information").length]].map(([label, n]) => (
          <Card key={label as string}><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="text-3xl font-bold">{n}</p>
            <p className="text-xs text-slate-500">El Oued communes, literature (re-verify)</p></Card>
        ))}
      </div>

      <Card className="mb-4">
        <h2 className="mb-2 font-bold">Dispersal timeline — Tunisia → El Oued → other wilayas</h2>
        <ol className="space-y-2 text-sm">
          {literature.timeline.map((r, i) => (
            <li key={i} className="border-l-4 border-emerald-800/30 pl-3">
              <p><strong>{[r.date_start, r.date_end].filter(Boolean).join("–") || "—"}</strong> · {r.event}</p>
              <p className="text-xs text-slate-500">{r.place}{r.mechanism ? ` · ${r.mechanism}` : ""} · confidence: {r.confidence} · <SourceLink url={r.source_url} label={r.citation} />{r.verification_status ? ` · ${r.verification_status}` : ""}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Pathway ratings</h2>
          <ul className="space-y-2 text-sm">
            {PATHWAY_RATINGS.map((p) => <li key={p.pathway}><strong>{p.pathway}:</strong> {p.rating}</li>)}
          </ul>
          <p className="mt-2 text-xs text-slate-500">No dispersal arrows are drawn: sources publish no usable coordinates for the Tunisian oases or the crossing.</p>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Other wilayas</h2>
          <ul className="space-y-2 text-sm">
            {WILAYA_STATUS.map((w) => <li key={w.wilaya}><strong>{w.wilaya}:</strong> {w.status}</li>)}
          </ul>
        </Card>
      </div>

      <input className={`${inputCls} mb-3 max-w-sm`} placeholder={`${t.search} detection sites`} value={query} onChange={(e) => setQuery(e.target.value)} />
      <Card className="mb-4 overflow-x-auto">
        <h2 className="mb-2 font-bold">Detection sites ({sites.length})</h2>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="py-1 pr-2">ID</th><th className="pr-2">Site</th><th className="pr-2">Date</th><th className="pr-2">Numbers</th><th className="pr-2">Precision / status</th><th>Source</th></tr></thead>
          <tbody>
            {sites.map((r) => (
              <tr key={r.record_id} className="border-b align-top">
                <td className="py-1 pr-2 font-medium">{r.record_id}</td>
                <td className="pr-2">{r.site_name}, {r.municipality} ({r.country})</td>
                <td className="pr-2">{r.date_text}</td>
                <td className="pr-2">{r.numbers_as_published}</td>
                <td className="pr-2">{r.coordinate_precision} · {r.status}{r.verification_flag ? ` · ${r.verification_flag}` : ""}</td>
                <td><SourceLink url={r.source_url} label={r.citation} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-x-auto">
        <h2 className="mb-2 font-bold">El Oued commune chronology (literature)</h2>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="py-1 pr-2">Commune</th><th className="pr-2">First record</th><th className="pr-2">Jan 2022 infested/inspected</th><th className="pr-2">Sept 2022 infested</th><th className="pr-2">May 2024</th><th>Notes</th></tr></thead>
          <tbody>
            {literature.communes.map((c) => (
              <tr key={c.commune} className="border-b align-top">
                <td className="py-1 pr-2 font-medium">{c.commune}</td>
                <td className="pr-2">{c.first_record_as_published || "—"}</td>
                <td className="pr-2">{c.jan_2022_infested_palms || "—"} / {c.jan_2022_inspected_palms || "—"}</td>
                <td className="pr-2">{c.sept_2022_infested_palms || "—"}</td>
                <td className="pr-2">{c.record_status === "no_information" ? "No information" : c.status_may_2024}</td>
                <td className="text-xs text-slate-600">{c.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">Source: Mouane et al. 2026 Table 1 (DSA El Oued synthesis) — re-verify against DSA/INPV originals. “No information” is never pest-free.</p>
      </Card>
    </>
  );
}
