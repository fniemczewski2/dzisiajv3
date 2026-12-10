// __tests__/lib/yearSummary/activity.test.ts

import { describe, expect, it } from "vitest";
import {
  activeDays,
  countByMonth,
  longestStreak,
  summarizeHabits,
  summarizeMeals,
  summarizeTasks,
  summarizeWork,
} from "@/lib/yearSummary/activity";

describe("funkcje wspólne", () => {
  it("countByMonth układa wpisy w miesiące", () => {
    const months = countByMonth([{ date: "2026-01-05" }, { date: "2026-03-02" }, { date: "2026-03-09" }]);
    expect(months[0]).toBe(1);
    expect(months[2]).toBe(2);
    expect(months).toHaveLength(12);
  });

  it("activeDays liczy dni, nie wpisy", () => {
    expect(activeDays([{ date: "2026-01-05" }, { date: "2026-01-05" }, { date: "2026-01-06" }])).toBe(2);
  });

  it("longestStreak znajduje najdłuższy ciąg kolejnych dni", () => {
    expect(
      longestStreak([{ date: "2026-01-01" }, { date: "2026-01-02" }, { date: "2026-01-03" }, { date: "2026-01-05" }])
    ).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("longestStreak liczy przejście przez koniec miesiąca", () => {
    expect(longestStreak([{ date: "2026-01-31" }, { date: "2026-02-01" }])).toBe(2);
  });
});

describe("summarizeTasks", () => {
  it("liczy założone, wykonane i skuteczność", () => {
    const s = summarizeTasks([
      { date: "2026-01-05", status: "done", category: "Fundacja" },
      { date: "2026-01-06", status: "pending", category: "Fundacja" },
      { date: "2026-02-06", status: "done", category: null },
    ]);
    expect(s).toMatchObject({ created: 3, done: 2 });
    expect(s.completion).toBeCloseTo(66.67, 1);
    expect(s.byCategory[0]).toEqual({ name: "Fundacja", count: 2 });
    expect(s.byCategory[1].name).toBe("Bez kategorii");
  });

  it("rok bez zadań nie liczy skuteczności", () => {
    expect(summarizeTasks([]).completion).toBeNull();
  });
});

describe("summarizeHabits", () => {
  it("dzień bez odhaczeń nie liczy się jako dzień z nawykiem, woda liczy się zawsze", () => {
    const s = summarizeHabits([
      { date: "2026-01-01", habits_done: ["woda", "spacer"], water_amount: 2 },
      { date: "2026-01-02", habits_done: [], water_amount: 1.5 },
      { date: "2026-01-03", habits_done: ["woda"], water_amount: null },
    ]);
    expect(s.days).toBe(2);
    expect(s.checks).toBe(3);
    expect(s.water).toBe(3.5);
    expect(s.byHabit[0]).toEqual({ id: "woda", count: 2 });
    expect(s.longestStreak).toBe(1);
  });
});

describe("summarizeWork", () => {
  it("sumuje godziny, pomija wpisy bez końca i odwrócone", () => {
    const s = summarizeWork([
      { start_time: "2026-01-05T08:00:00", end_time: "2026-01-05T12:00:00" },
      { start_time: "2026-01-05T13:00:00", end_time: "2026-01-05T17:30:00" },
      { start_time: "2026-01-06T09:00:00", end_time: null },
      { start_time: "2026-01-07T10:00:00", end_time: "2026-01-07T09:00:00" },
    ]);
    expect(s.hours).toBeCloseTo(8.5);
    expect(s.days).toBe(1);
    expect(s.longestDay).toBeCloseTo(8.5);
    expect(s.hoursByMonth[0]).toBeCloseTo(8.5);
  });
});

describe("summarizeMeals", () => {
  it("liczy posiłki, dni, pory i najczęstsze dania", () => {
    const s = summarizeMeals([
      { date: "2026-01-05", slot: "breakfast", name: "Owsianka" },
      { date: "2026-01-05", slot: "lunch", name: "Zupa" },
      { date: "2026-01-06", slot: "breakfast", name: " owsianka " },
    ]);
    expect(s.meals).toBe(3);
    expect(s.days).toBe(2);
    expect(s.bySlot[0]).toEqual({ name: "breakfast", count: 2 });
    // Nazwy różnią się tylko wielkością liter – celowo traktujemy je jako osobne dania,
    // bo użytkownik zapisuje je po swojemu i scalanie zmieniałoby jego dane.
    expect(s.topDishes.map((d) => d.name)).toContain("owsianka");
  });
});

describe("odporność na niepełne wiersze", () => {
  it("pusty wpis w habits_done nie trafia na listę, ale liczy się do odhaczeń", () => {
    const summary = summarizeHabits([
      { date: "2026-01-01", habits_done: ["Woda", null as unknown as string, " "], water_amount: null },
    ]);
    expect(summary.byHabit).toEqual([{ id: "Woda", count: 1 }]);
    expect(summary.checks).toBe(3);
  });

  it("posiłek bez nazwy nie tworzy pozycji listy dań", () => {
    const summary = summarizeMeals([
      { date: "2026-01-01", slot: "breakfast", name: null as unknown as string },
      { date: "2026-01-01", slot: "breakfast", name: "Owsianka" },
    ]);
    expect(summary.meals).toBe(2);
    expect(summary.topDishes).toEqual([{ name: "Owsianka", count: 1 }]);
  });
});
