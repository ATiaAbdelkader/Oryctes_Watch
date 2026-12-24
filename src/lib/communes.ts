/**
 * El Oued commune literature status by year, derived only from
 * data/commune-chronology.csv (Mouane et al. 2026 synthesis, flagged
 * re_verify_against_original). Borders are orientation only: a commune with
 * no dated record is "no_information", never pest-free, and the May-2024
 * "not infested (as published)" class is a published statement about that
 * survey — not proof of absence.
 */
export type CommuneYearStatus =
  | "recorded"
  | "severe"
  | "low"
  | "historical"
  | "not_infested_as_published"
  | "no_information";

export type CommuneRow = Record<string, string>;

/**
 * Year a commune first enters the published record.
 * - "2018 (survey 2016-17)" (Douar El Ma, Ben Guecha): the Chouia survey ran
 *   Sept 2016–Apr 2017, so the commune is recorded by 2017, not by the 2018
 *   publication year.
 * - Otherwise the first 4-digit year as published (e.g. Mih Ouensa
 *   "2020 (farmer, Nov); confirmed 2021" -> 2020; Ourmes
 *   "2023 (register); larvae in goat stable 2021" -> 2023, the register year
 *   the chronology counts).
 * - Blank -> null (no dated record published).
 */
export function firstRecordYear(row: CommuneRow): number | null {
  const text = (row.first_record_as_published ?? "").trim();
  if (!text) return null;
  if (/survey\s+2016-17/i.test(text)) return 2017;
  const m = text.match(/\b(19|20)\d{2}\b/);
  return m ? Number(m[0]) : null;
}

export function communeStatusInYear(row: CommuneRow, year: number): CommuneYearStatus {
  const first = firstRecordYear(row);
  if (year >= 2024) {
    // May-2024 classes as published.
    if (row.record_status === "historical") return "historical";
    if (row.status_may_2024 === "Severe") return "severe";
    if (row.status_may_2024 === "Low") return "low";
    if (first != null && first <= 2023) return "recorded";
    return "not_infested_as_published";
  }
  if (first != null && year >= first) return "recorded";
  return "no_information";
}

export function communeCountsByYear(
  rows: CommuneRow[],
  year: number,
): Record<CommuneYearStatus, number> {
  const counts: Record<CommuneYearStatus, number> = {
    recorded: 0,
    severe: 0,
    low: 0,
    historical: 0,
    not_infested_as_published: 0,
    no_information: 0,
  };
  for (const row of rows) counts[communeStatusInYear(row, year)] += 1;
  return counts;
}

/** Communes ever recorded in the literature up to and including `year`. */
export function recordedByYear(rows: CommuneRow[], year: number): number {
  return rows.filter((r) => {
    const first = firstRecordYear(r);
    return first != null && first <= year;
  }).length;
}
