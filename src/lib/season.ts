export const PATHWAY_RATINGS = [
  { pathway: "Infested palm offshoots", rating: "Supported as mechanism; specific border crossing undocumented" },
  { pathway: "Manure / organic matter transport", rating: "Plausible, unproven (breeding in manure proven; shipment not documented)" },
  { pathway: "Adult flight", rating: "Short-distance only (“a few ten meters”); no km-scale range found" },
  { pathway: "Long flight / wind / vehicles / date-fruit trade", rating: "Speculative — no evidence found" },
] as const;

export const WILAYA_STATUS = [
  { wilaya: "El Oued", status: "Confirmed established (only wilaya with confirmed published occurrence)" },
  { wilaya: "Biskra (Ziban)", status: "Suspected, unverified — Tolga 2022 report, no voucher; not confirmed" },
  { wilaya: "Ouargla / Oued Righ, Touggourt, El M'Ghair", status: "At-risk, no record found" },
  { wilaya: "Ghardaïa, Adrar, Timimoun, Béchar, Tamanrasset, Illizi, Djanet, Khenchela, Tébessa", status: "No information found — not pest-free" },
] as const;

export const SEASON = [
  { months: "Jan–Mar", label: "Hibernation", action: "Larval inspection in residues/manure; sanitation; plan trapping." },
  { months: "Apr–Jun", label: "Flight begins", action: "Light traps out; inspect offshoot movements and new plantings." },
  { months: "Jul", label: "Peak onset (Tunisian series)", action: "Intensify trapping and crown inspection." },
  { months: "Aug", label: "Peak flight (El Oued)", action: "Maximum trapping/inspection effort; verify suspected records." },
  { months: "Sep–Dec", label: "Flight continues", action: "Continue trapping; follow up suspected and recent confirmed farms." },
] as const;
