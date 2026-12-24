import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import {
  communeCountsByYear,
  communeStatusInYear,
  firstRecordYear,
  recordedByYear,
} from "./communes";

const rows = parseCsv(
  readFileSync(path.join(process.cwd(), "data", "commune-chronology.csv"), "utf8"),
);
const byName = (name: string) => rows.find((r) => r.commune === name)!;

describe("commune chronology dataset", () => {
  it("covers all 22 El Oued communes", () => {
    expect(rows).toHaveLength(22);
  });
});

describe("firstRecordYear", () => {
  it("parses plain years as published", () => {
    expect(firstRecordYear(byName("Taleb Larbi"))).toBe(2012);
    expect(firstRecordYear(byName("Hassi Khalifa"))).toBe(2021);
    expect(firstRecordYear(byName("Hamraia"))).toBe(2022);
  });
  it("counts the Chouia survey communes by survey end (2017), not publication (2018)", () => {
    expect(firstRecordYear(byName("Douar El Ma"))).toBe(2017);
    expect(firstRecordYear(byName("Ben Guecha"))).toBe(2017);
  });
  it("keeps Mih Ouensa at the 2020 farmer report and Ourmes at the 2023 register year", () => {
    expect(firstRecordYear(byName("Mih Ouensa"))).toBe(2020);
    expect(firstRecordYear(byName("Ourmes"))).toBe(2023);
  });
  it("blank first record means no dated record", () => {
    expect(firstRecordYear(byName("Magrane"))).toBeNull();
    expect(firstRecordYear(byName("Guemar"))).toBeNull();
  });
});

describe("commune status by year (literature chronology expectations)", () => {
  it("2012: exactly 1 commune recorded (Taleb Larbi), 21 no information", () => {
    expect(recordedByYear(rows, 2012)).toBe(1);
    const c = communeCountsByYear(rows, 2012);
    expect(c.recorded).toBe(1);
    expect(c.no_information).toBe(21);
    expect(communeStatusInYear(byName("Taleb Larbi"), 2012)).toBe("recorded");
    expect(communeStatusInYear(byName("Douar El Ma"), 2012)).toBe("no_information");
  });
  it("2017: 3 communes recorded after the Chouia survey", () => {
    expect(recordedByYear(rows, 2017)).toBe(3);
    expect(communeCountsByYear(rows, 2017).recorded).toBe(3);
  });
  it("2023: 12 communes ever recorded", () => {
    expect(recordedByYear(rows, 2023)).toBe(12);
    expect(communeCountsByYear(rows, 2023).recorded).toBe(12);
    expect(communeCountsByYear(rows, 2023).no_information).toBe(10);
  });
  it("May 2024: 4 Severe / 6 Low / 2 historical / 10 not infested as published", () => {
    const c = communeCountsByYear(rows, 2024);
    expect(c.severe).toBe(4);
    expect(c.low).toBe(6);
    expect(c.historical).toBe(2);
    expect(c.not_infested_as_published).toBe(10);
    expect(c.no_information).toBe(0);
    expect(communeStatusInYear(byName("Debila"), 2024)).toBe("historical");
    expect(communeStatusInYear(byName("Mih Ouensa"), 2024)).toBe("historical");
    expect(communeStatusInYear(byName("Taleb Larbi"), 2024)).toBe("severe");
    expect(communeStatusInYear(byName("Ourmes"), 2024)).toBe("low");
  });
  it("no-record communes are never labelled pest-free in any year", () => {
    for (const year of [2012, 2017, 2020, 2023]) {
      expect(communeStatusInYear(byName("Magrane"), year)).toBe("no_information");
    }
    expect(communeStatusInYear(byName("Magrane"), 2024)).toBe("not_infested_as_published");
  });
  it("historical communes were recorded before 2024, not absent", () => {
    expect(communeStatusInYear(byName("Debila"), 2022)).toBe("recorded");
    expect(communeStatusInYear(byName("Mih Ouensa"), 2021)).toBe("recorded");
  });
});
