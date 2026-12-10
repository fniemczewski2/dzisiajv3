// __tests__/lib/yearSummary/events.test.ts

import { describe, it, expect } from "vitest";
import { summarizeEvents, WEEKDAY_NAMES } from "@/lib/yearSummary/events";

describe("summarizeEvents", () => {
  it("liczy wydarzenia w miesiącach i dniach tygodnia", () => {
    // 2026-03-02 to poniedziałek.
    const summary = summarizeEvents([
      { start_time: "2026-03-02T10:00:00+00", category: "Praca" },
      { start_time: "2026-03-02T12:00:00+00", category: "Praca" },
      { start_time: "2026-04-04T09:00:00+00", category: null },
    ]);
    expect(summary.total).toBe(3);
    expect(summary.byMonth[2]).toBe(2);
    expect(summary.byMonth[3]).toBe(1);
    expect(WEEKDAY_NAMES[summary.busiestWeekday as number]).toBe("poniedziałek");
    expect(summary.busiestDay).toEqual({ date: "2026-03-02", count: 2 });
  });

  it("wydarzenie bez kategorii trafia do osobnej pozycji", () => {
    const summary = summarizeEvents([{ start_time: "2026-05-05T08:00:00+00", category: "  " }]);
    expect(summary.byCategory).toEqual([{ name: "Bez kategorii", count: 1 }]);
  });

  it("pusty rok nie wskazuje najbardziej zajętego miesiąca", () => {
    const summary = summarizeEvents([]);
    expect(summary).toMatchObject({ total: 0, busiestMonth: null, busiestWeekday: null, busiestDay: null });
  });
});
