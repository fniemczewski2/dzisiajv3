// __tests__/lib/trainFinished.test.ts
//
// Pociąg w trasie zostaje „bieżący”: samo podanie przewidywanego przyjazdu przez PKP PLK
// nie kończy przejazdu i nie zamyka okna odpytywania.

import { describe, it, expect } from "vitest";
import { trainTimePhase, trainStatusWindow } from "@/lib/trainPlan";

const train = { date: "2026-11-25", departureTime: "06:35", plannedArrival: "08:40" };

describe("faza pociągu", () => {
  it("w trakcie przejazdu jest bieżący", () => {
    expect(trainTimePhase(train, new Date(2026, 10, 25, 7, 30))).toBe("current");
  });

  it("na 2 h przed odjazdem jest bieżący (okno zaczyna się 3 h wcześniej)", () => {
    expect(trainTimePhase(train, new Date(2026, 10, 25, 4, 35))).toBe("current");
  });

  it("na 4 h przed odjazdem jest nadchodzący", () => {
    expect(trainTimePhase(train, new Date(2026, 10, 25, 2, 35))).toBe("upcoming");
  });

  it("zapisany wynik zamyka okno i przenosi do odbytych", () => {
    const done = { ...train, finalRecordedAt: "2026-11-25T08:45:00Z" };
    expect(trainStatusWindow(done)).toBeNull();
    expect(trainTimePhase(done, new Date(2026, 10, 25, 7, 30))).toBe("past");
  });
});
