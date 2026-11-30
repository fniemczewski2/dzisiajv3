// __tests__/lib/taskSkip.test.ts
//
// Odwołanie pojedynczego terminu zadania cyklicznego: dzień trafia na listę odwołanych,
// a kolejne wystąpienia wypadają zgodnie z regułą.

import { describe, it, expect } from "vitest";
import { nextTaskOccurrence } from "@/lib/taskRecurrence";
import { projectTaskOccurrences } from "@/lib/taskOccurrences";
import type { Task } from "@/types/tasks";

const weekly = {
  id: "t1",
  title: "Podlewanie",
  due_date: "2026-11-23",
  recurrence_anchor: "2026-11-23",
  is_recurring: true,
  recurrence: { freq: "weekly", interval: 1 },
  status: "pending",
} as unknown as Task;

describe("nextTaskOccurrence", () => {
  it("kolejny termin tydzień później", () => {
    expect(nextTaskOccurrence(weekly, "2026-11-23")).toBe("2026-11-30");
  });

  it("odwołany termin jest przeskakiwany", () => {
    const task = { ...weekly, skipped_dates: ["2026-11-30"] };
    expect(nextTaskOccurrence(task, "2026-11-23")).toBe("2026-12-07");
  });
});

describe("projectTaskOccurrences", () => {
  it("podglądy pomijają odwołane terminy", () => {
    const task = { ...weekly, skipped_dates: ["2026-11-30"] };
    const days = projectTaskOccurrences([task], "2026-11-24", "2026-12-14", "2026-11-24").map((p) => p.date);
    expect(days).not.toContain("2026-11-30");
    expect(days).toContain("2026-12-07");
  });
});
