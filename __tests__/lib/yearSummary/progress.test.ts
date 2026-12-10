// __tests__/lib/yearSummary/progress.test.ts

import { describe, it, expect } from "vitest";
import { summarizeProgress } from "@/lib/yearSummary/progress";

const streak = (name: string, start: string) => ({ name, start_date: start, icon: null });

describe("summarizeProgress", () => {
  it("rok zamknięty liczy dni do 31 grudnia", () => {
    const summary = summarizeProgress([streak("Bieganie", "2025-12-31")], 2025, "2026-12-10");
    expect(summary.streaks[0]).toMatchObject({ days: 1, daysInYear: 1, startedThisYear: true });
  });

  it("rok bieżący kończy się dzisiaj, a nie 31 grudnia", () => {
    const summary = summarizeProgress([streak("Bieganie", "2026-12-01")], 2026, "2026-12-10");
    expect(summary.streaks[0].days).toBe(10);
  });

  it("seria z poprzednich lat ma dni ogółem większe niż dni w roku", () => {
    const summary = summarizeProgress([streak("Bez alkoholu", "2025-12-30")], 2026, "2026-01-10");
    expect(summary.streaks[0]).toMatchObject({ days: 12, daysInYear: 10, startedThisYear: false });
  });

  it("seria rozpoczęta po końcu okresu nie jest pokazywana", () => {
    const summary = summarizeProgress([streak("Nowa", "2026-12-20")], 2026, "2026-12-10");
    expect(summary.streaks).toHaveLength(0);
    expect(summary.longest).toBeNull();
  });

  it("sortuje od najdłuższej", () => {
    const summary = summarizeProgress(
      [streak("Krótka", "2026-12-01"), streak("Długa", "2026-01-01")],
      2026,
      "2026-12-10"
    );
    expect(summary.streaks.map((s) => s.name)).toEqual(["Długa", "Krótka"]);
    expect(summary.longest?.name).toBe("Długa");
  });
});
