// __tests__/lib/energy.test.ts

import { describe, it, expect } from "vitest";
import { activeEnergy, filterByEnergy, normalizeEnergyProfiles, DEFAULT_ENERGY_PROFILES } from "@/lib/energy";

const on = { energy_mode_enabled: true, energy_level: "low" as const, energy_date: "2026-12-29" };

describe("energy mode", () => {
  it("applies only when enabled and chosen for that day", () => {
    expect(activeEnergy(on, "2026-12-29")?.max_priority).toBe(2);
    expect(activeEnergy(on, "2026-12-30")).toBeNull();
    expect(activeEnergy({ ...on, energy_mode_enabled: false }, "2026-12-29")).toBeNull();
  });

  it("hides lower priorities but keeps tasks waiting for acceptance", () => {
    const tasks = [{ priority: 1 }, { priority: 4 }, { priority: 5, status: "waiting_for_acceptance" }];
    expect(filterByEnergy(tasks, activeEnergy(on, "2026-12-29"))).toEqual([tasks[0], tasks[2]]);
    expect(filterByEnergy(tasks, null)).toHaveLength(3);
  });

  it("repairs invalid profiles", () => {
    expect(normalizeEnergyProfiles({ low: { max_priority: 9 } })).toEqual(DEFAULT_ENERGY_PROFILES);
  });
});
