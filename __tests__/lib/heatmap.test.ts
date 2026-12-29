// __tests__/lib/heatmap.test.ts

import { describe, it, expect } from "vitest";
import { buildHeatmap } from "@/lib/yearSummary/heatmap";

describe("buildHeatmap", () => {
  it("counts done tasks, habit checks and work days", () => {
    const map = buildHeatmap(
      2026,
      [
        { date: "2026-01-01", status: "done", category: null },
        { date: "2026-01-02", status: "pending", category: null },
      ],
      [{ date: "2026-01-01", habits_done: ["a", "b"], water_amount: 0 }],
      [{ start_time: "2026-01-03T08:00:00+00", end_time: null }]
    );
    expect(map.days).toHaveLength(365);
    expect(map.offset).toBe(3);
    expect(map.activeDays).toBe(2);
    expect(map.days.slice(0, 3).map((d) => [d.count, d.level])).toEqual([
      [3, 4],
      [0, 0],
      [1, 2],
    ]);
  });
});
