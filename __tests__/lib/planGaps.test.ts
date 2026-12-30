// __tests__/lib/planGaps.test.ts

import { describe, it, expect } from "vitest";
import { planRows } from "@/lib/planGaps";

describe("planRows", () => {
  it("łączy co najmniej dwie kolejne puste godziny", () => {
    expect(planRows({ "06:00": [], "07:00": [], "08:00": [1], "09:00": [] })).toEqual([
      { kind: "gap", key: "06:00", end: "08:00", hours: ["06:00", "07:00"] },
      { kind: "hour", key: "08:00" },
      { kind: "hour", key: "09:00" },
    ]);
  });

  it("nie łączy godzin, między którymi plan coś pominął", () => {
    expect(planRows({ "06:00": [], "10:00": [] }).map((r) => r.kind)).toEqual(["hour", "hour"]);
  });
});
