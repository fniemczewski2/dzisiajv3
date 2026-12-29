// __tests__/hooks/usePlanByHourRoutines.test.ts

import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePlanByHour } from "@/hooks/usePlanByHour";

const base = {
  schemas: [],
  events: [],
  workLogs: [],
  scheduledTasks: [],
  currentDayOfWeek: 1,
  isToday: false,
  overrides: [{ schema_id: "carried-1", carried_label: "Trening", new_time: "07:30", is_hidden: false }],
};

describe("usePlanByHour with carried routines", () => {
  it("shows a routine carried from the previous day without any schema", () => {
    const { result } = renderHook(() => usePlanByHour(base));
    expect(result.current["07:00"]).toEqual([{ id: "carried-1", title: "Trening", type: "schema" }]);
  });

  it("hides it when the energy mode hides routines", () => {
    const { result } = renderHook(() => usePlanByHour({ ...base, hideRoutines: true }));
    expect(result.current["07:00"]).toEqual([]);
  });
});
