// __tests__/lib/taskRollover.test.ts

import { describe, expect, it } from "vitest";
import { groupByDueDate, rolloverMessage, rolloverStamp } from "@/lib/taskRollover";

describe("rolloverStamp", () => {
  it("rozróżnia konto i dobę", () => {
    expect(rolloverStamp("u1", "2026-12-08")).toBe("u1:2026-12-08");
    expect(rolloverStamp("u1", "2026-12-08")).not.toBe(rolloverStamp("u2", "2026-12-08"));
    expect(rolloverStamp("u1", "2026-12-08")).not.toBe(rolloverStamp("u1", "2026-12-09"));
  });
});

describe("groupByDueDate", () => {
  it("grupuje identyfikatory po dawnym terminie", () => {
    const groups = groupByDueDate([
      { id: "1", due_date: "2026-12-01" },
      { id: "2", due_date: "2026-12-02" },
      { id: "3", due_date: "2026-12-01" },
    ]);
    expect([...groups.keys()]).toEqual(["2026-12-01", "2026-12-02"]);
    expect(groups.get("2026-12-01")).toEqual(["1", "3"]);
    expect(groups.get("2026-12-02")).toEqual(["2"]);
  });

  it("pomija wiersze bez terminu", () => {
    expect(groupByDueDate([{ id: "1", due_date: "" }]).size).toBe(0);
  });
});

describe("rolloverMessage", () => {
  it("odmienia liczbę zadań", () => {
    expect(rolloverMessage(1)).toContain("1 zaległe zadanie");
    expect(rolloverMessage(3)).toContain("3 zaległe zadania");
    expect(rolloverMessage(5)).toContain("5 zaległych zadań");
    expect(rolloverMessage(12)).toContain("12 zaległych zadań");
    expect(rolloverMessage(22)).toContain("22 zaległe zadania");
  });
});
