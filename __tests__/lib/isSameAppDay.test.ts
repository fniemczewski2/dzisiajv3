// __tests__/lib/isSameAppDay.test.ts

import { describe, expect, it } from "vitest";
import { isSameAppDay } from "@/lib/dateUtils";

describe("isSameAppDay", () => {
  it("liczy dzień w strefie Europe/Warsaw", () => {
    expect(isSameAppDay("2026-12-29T23:30:00.000Z", "2026-12-30")).toBe(true);
    expect(isSameAppDay("2026-12-30T23:30:00.000Z", "2026-12-30")).toBe(false);
  });

  it("odrzuca niepoprawną datę", () => {
    expect(isSameAppDay("brak", "2026-12-30")).toBe(false);
  });
});
