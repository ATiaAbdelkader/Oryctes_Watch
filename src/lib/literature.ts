import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv";
import type { LiteratureData } from "./types";

/**
 * Literature datasets are read server-side from the repo's data/ CSVs so the
 * app and the published datasets can never drift apart. These are published
 * records with citations/precision flags — never field observations.
 */
export function loadLiterature(): LiteratureData {
  const read = (name: string) => parseCsv(readFileSync(path.join(process.cwd(), "data", name), "utf8"));
  return {
    timeline: read("timeline.csv"),
    detectionSites: read("detection-sites.csv"),
    communes: read("commune-chronology.csv"),
    markets: read("markets.csv"),
  };
}

