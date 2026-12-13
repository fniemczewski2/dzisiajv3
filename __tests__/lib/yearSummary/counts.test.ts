// __tests__/lib/yearSummary/counts.test.ts

import { describe, it, expect } from "vitest";
import { YEAR_COUNT_SOURCES, yearBounds } from "@/lib/yearSummary/counts";
import { TABLE_COLUMNS } from "@/lib/db/columns";
import { NAVIGATION_BUTTONS } from "@/config/modules";

describe("yearBounds", () => {
  it("kolumna z godziną dostaje pełny znacznik czasu", () => {
    expect(yearBounds(2026, true)).toEqual({ from: "2026-01-01T00:00:00", to: "2026-12-31T23:59:59" });
  });

  it("kolumna dzienna dostaje same daty", () => {
    expect(yearBounds(2026, false)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
});

describe("YEAR_COUNT_SOURCES", () => {
  it("każde źródło wskazuje istniejącą tabelę i jej kolumnę z datą", () => {
    for (const source of YEAR_COUNT_SOURCES) {
      const columns = TABLE_COLUMNS[source.table as keyof typeof TABLE_COLUMNS];
      expect(columns, `tabela ${source.table}`).toBeDefined();
      expect(columns.split(", "), `${source.table}.${source.dateColumn}`).toContain(source.dateColumn);
    }
  });

  it("każde źródło wskazuje moduł z menu", () => {
    const paths = new Set(NAVIGATION_BUTTONS.map((b) => b.path));
    for (const source of YEAR_COUNT_SOURCES) {
      expect(paths.has(source.module), `moduł ${source.module}`).toBe(true);
    }
  });

  it("klucze są unikalne", () => {
    const keys = YEAR_COUNT_SOURCES.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
