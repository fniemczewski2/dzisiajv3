// __tests__/lib/yearSummary/report.test.ts

import { describe, it, expect } from "vitest";
import { buildYearReport, yearReportFileName } from "@/lib/yearSummary/report";

describe("buildYearReport", () => {
  it("zapisuje nagłówek YAML i sekcje", () => {
    const markdown = buildYearReport(
      2026,
      [
        {
          title: "Pociągi",
          stats: [{ label: "Przejazdy", value: "42" }],
          tables: [{ title: "Trasy", headers: ["Trasa", "Przejazdy"], rows: [["Poznań → Warszawa", "10"]] }],
        },
      ],
      "2026-12-10"
    );
    expect(markdown).toContain("rok: 2026");
    expect(markdown).toContain("## Pociągi");
    expect(markdown).toContain("- **Przejazdy:** 42");
    expect(markdown).toContain("| Poznań → Warszawa | 10 |");
  });

  it("pomija sekcje bez danych", () => {
    const markdown = buildYearReport(2026, [{ title: "Puste", stats: [] }], "2026-12-10");
    expect(markdown).not.toContain("## Puste");
    expect(markdown).toContain("Brak danych do podsumowania.");
  });

  it("zabezpiecza pionową kreskę w komórce tabeli", () => {
    const markdown = buildYearReport(
      2026,
      [{ title: "T", stats: [], tables: [{ title: "L", headers: ["A"], rows: [["x | y"]] }] }],
      "2026-12-10"
    );
    expect(markdown).toContain("| x \\| y |");
  });

  it("pusta komórka nie przerywa eksportu", () => {
    const markdown = buildYearReport(
      2026,
      [
        {
          title: "T",
          stats: [],
          tables: [
            {
              title: "L",
              headers: ["Nazwa", "Liczba"],
              // Wiersz z bazy bywa niepełny – eksport ma to przeżyć, a nie wywalić całego pliku.
              rows: [[undefined as unknown as string, "3"], ["Tylko nazwa"]],
            },
          ],
        },
      ],
      "2026-12-10"
    );
    expect(markdown).toContain("|  | 3 |");
    expect(markdown).toContain("| Tylko nazwa |  |");
  });

  it("nazwa pliku zawiera rok", () => {
    expect(yearReportFileName(2026)).toBe("podsumowanie-2026.md");
  });
});
