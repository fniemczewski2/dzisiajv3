// __tests__/hooks/getMajorMilestone.test.ts
//
// Kamienie milowe serii pokazywane w porannym briefingu i w Postępach.

import { describe, it, expect } from "vitest";
import { getMilestoneMessage } from "@/hooks/db/useStreaks";

describe("getMilestoneMessage", () => {
  it.each([
    ["2026-01-01", "2026-01-01", "Dobry start!"],
    ["2026-01-01", "2026-01-08", "Pierwszy tydzień!"],
    ["2026-01-01", "2026-02-01", "Pierwszy miesiąc!"],
    ["2026-01-15", "2026-10-15", "9 miesięcy!"],
    ["2025-03-10", "2026-03-10", "ROK!"],
    ["2026-01-01", "2026-03-09", "67 dni!"],
    ["2026-01-01", "2026-03-11", "69 dni!"],
    ["2026-01-01", "2026-04-11", "100 dni!"],
    ["2025-01-01", "2026-02-25", "420 dni!"],
  ])("%s → %s: %s", (start, now, expected) => {
    expect(getMilestoneMessage(start, now)).toBe(expected);
  });

  it("2137 dni", () => {
    const start = new Date(2020, 0, 1);
    expect(getMilestoneMessage(start, new Date(2020, 0, 1 + 2137))).toBe("2137 dni!");
  });

  it("zwykły dzień nie ma kamienia milowego", () => {
    expect(getMilestoneMessage("2026-01-01", "2026-01-20")).toBe("");
  });
});
