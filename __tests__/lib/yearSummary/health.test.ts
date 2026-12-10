// __tests__/lib/yearSummary/health.test.ts

import { describe, it, expect } from "vitest";
import { summarizeHealth, summarizeMoods } from "@/lib/yearSummary/health";

describe("summarizeHealth", () => {
  it("średnią liczy po dniach z pomiarem, nie po wszystkich dniach", () => {
    const summary = summarizeHealth([
      { date: "2026-01-01", steps: 10000, sleep_minutes: 420 },
      { date: "2026-01-02", steps: null, sleep_minutes: null },
      { date: "2026-01-03", steps: 6000, sleep_minutes: 480 },
    ]);
    expect(summary.totalSteps).toBe(16000);
    expect(summary.daysWithSteps).toBe(2);
    expect(summary.avgSteps).toBe(8000);
    expect(summary.avgSleepMinutes).toBe(450);
  });

  it("wskazuje dzień z największą liczbą kroków", () => {
    const summary = summarizeHealth([
      { date: "2026-02-01", steps: 3000, sleep_minutes: null },
      { date: "2026-02-02", steps: 21000, sleep_minutes: null },
    ]);
    expect(summary.bestStepsDay).toEqual({ date: "2026-02-02", steps: 21000 });
    expect(summary.stepsByMonth[1]).toBe(12000);
  });

  it("brak pomiarów nie daje średniej", () => {
    const summary = summarizeHealth([]);
    expect(summary.avgSteps).toBeNull();
    expect(summary.avgSleepMinutes).toBeNull();
  });
});

describe("summarizeMoods", () => {
  it("podstawia etykiety z ustawień, a nieznane oznacza jako Inny", () => {
    const summary = summarizeMoods(
      [
        { date: "2026-01-01", mood_id: "good" },
        { date: "2026-01-02", mood_id: "good" },
        { date: "2026-01-03", mood_id: "zzz" },
      ],
      [{ id: "good", label: "Dobry" }]
    );
    expect(summary.days).toBe(3);
    expect(summary.byMood).toEqual([
      { name: "Dobry", count: 2 },
      { name: "Inny", count: 1 },
    ]);
  });
});
