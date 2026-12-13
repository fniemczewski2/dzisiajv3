// __tests__/lib/availability.test.ts

import { describe, it, expect } from "vitest";
import { absenceRanges, exclusiveEnd, planBlocks, shiftDay, type ExistingBlock } from "@/lib/availability";

const event = (start: string, end: string, show_as?: string) => ({
  start_time: `${start}+00`,
  end_time: `${end}+00`,
  show_as,
});

describe("absenceRanges", () => {
  it("pomija wydarzenia krótsze niż doba", () => {
    expect(absenceRanges([event("2026-05-10T08:00:00", "2026-05-10T18:00:00")])).toEqual([]);
    expect(absenceRanges([event("2026-05-10T08:00:00", "2026-05-11T07:59:00")])).toEqual([]);
  });

  it("bierze wydarzenie trwające dokładnie dobę", () => {
    expect(absenceRanges([event("2026-05-10T08:00:00", "2026-05-11T08:00:00")])).toEqual([
      { start_date: "2026-05-10", end_date: "2026-05-11" },
    ]);
  });

  it("pomija wydarzenia oznaczone jako dostępny", () => {
    expect(absenceRanges([event("2026-05-10T00:00:00", "2026-05-15T23:59:00", "free")])).toEqual([]);
    expect(absenceRanges([event("2026-05-10T00:00:00", "2026-05-15T23:59:00", "busy")])).toHaveLength(1);
  });

  it("scala zakresy zachodzące i stykające się", () => {
    const ranges = absenceRanges([
      event("2026-05-10T00:00:00", "2026-05-12T23:59:00"),
      event("2026-05-12T00:00:00", "2026-05-14T23:59:00"),
      event("2026-05-15T00:00:00", "2026-05-16T23:59:00"),
    ]);
    expect(ranges).toEqual([{ start_date: "2026-05-10", end_date: "2026-05-16" }]);
  });

  it("zostawia osobne zakresy, gdy dzieli je wolny dzień", () => {
    const ranges = absenceRanges([
      event("2026-05-10T00:00:00", "2026-05-11T23:59:00"),
      event("2026-05-14T00:00:00", "2026-05-15T23:59:00"),
    ]);
    expect(ranges).toEqual([
      { start_date: "2026-05-10", end_date: "2026-05-11" },
      { start_date: "2026-05-14", end_date: "2026-05-15" },
    ]);
  });

  it("niepoprawne daty nie wywracają wyliczenia", () => {
    expect(absenceRanges([{ start_time: "", end_time: "" }])).toEqual([]);
  });
});

describe("planBlocks", () => {
  const existing = (start: string, end: string): ExistingBlock => ({
    id: `b-${start}`,
    remote_event_id: `r-${start}`,
    start_date: start,
    end_date: end,
  });

  it("dodaje brakujące, przedłuża zmienione, usuwa nieaktualne", () => {
    const plan = planBlocks(
      [
        { start_date: "2026-05-10", end_date: "2026-05-14" },
        { start_date: "2026-06-01", end_date: "2026-06-02" },
      ],
      [existing("2026-05-10", "2026-05-12"), existing("2026-04-01", "2026-04-03")]
    );

    expect(plan.create).toEqual([{ start_date: "2026-06-01", end_date: "2026-06-02" }]);
    expect(plan.update).toEqual([
      { id: "b-2026-05-10", remote_event_id: "r-2026-05-10", start_date: "2026-05-10", end_date: "2026-05-14" },
    ]);
    expect(plan.remove.map((b) => b.id)).toEqual(["b-2026-04-01"]);
  });

  it("brak zmian: pusty plan", () => {
    const plan = planBlocks(
      [{ start_date: "2026-05-10", end_date: "2026-05-12" }],
      [existing("2026-05-10", "2026-05-12")]
    );
    expect(plan).toEqual({ create: [], update: [], remove: [] });
  });

  it("usunięcie wszystkich wydarzeń kasuje wpisy", () => {
    const plan = planBlocks([], [existing("2026-05-10", "2026-05-12")]);
    expect(plan.remove).toHaveLength(1);
    expect(plan.create).toEqual([]);
  });
});

describe("daty", () => {
  it("koniec całodniowy jest rozłączny", () => {
    expect(exclusiveEnd({ start_date: "2026-05-10", end_date: "2026-05-14" })).toBe("2026-05-15");
  });

  it("przesunięcie dnia przechodzi przez koniec miesiąca i zmianę czasu", () => {
    expect(shiftDay("2026-05-31", 1)).toBe("2026-06-01");
    expect(shiftDay("2026-03-29", 1)).toBe("2026-03-30");
    expect(shiftDay("2026-01-01", -1)).toBe("2025-12-31");
  });
});
