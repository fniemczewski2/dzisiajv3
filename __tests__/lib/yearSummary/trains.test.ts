// __tests__/lib/yearSummary/trains.test.ts

import { describe, expect, it } from "vitest";
import { knownDistances, relationKey, routeKey, summarizeTrains, yearChange } from "@/lib/yearSummary/trains";
import type { TrackedTrain } from "@/types/transport";

const train = (over: Partial<TrackedTrain>): TrackedTrain =>
  ({
    id: Math.random().toString(),
    userId: "u",
    createdAt: "2026-01-01T00:00:00Z",
    trainNumber: "IC 1234",
    trainName: "MONIUSZKO",
    date: "2026-03-10",
    departureTime: "08:00",
    from: "Poznań Główny",
    to: "Warszawa Centralna",
    wagon: "",
    seat: "",
    ...over,
  }) as TrackedTrain;

describe("klucze tras", () => {
  it("trasa zachowuje kierunek, relacja go pomija", () => {
    expect(routeKey(" Poznań  Główny ", "Warszawa Centralna")).toBe("Poznań Główny → Warszawa Centralna");
    expect(routeKey("A", "B")).not.toBe(routeKey("B", "A"));
    expect(relationKey("A", "B")).toBe(relationKey("B", "A"));
  });
});

describe("knownDistances", () => {
  it("bierze największą zapisaną odległość relacji i pomija puste", () => {
    const map = knownDistances([
      train({ distanceKm: 310 }),
      train({ from: "Warszawa Centralna", to: "Poznań Główny", distanceKm: 318 }),
      train({ distanceKm: null }),
    ]);
    expect(map.get(relationKey("Poznań Główny", "Warszawa Centralna"))).toBe(318);
    expect(map.size).toBe(1);
  });
});

describe("summarizeTrains", () => {
  it("liczy trasy, kilometry z uzupełnieniem relacji i rozkład miesięczny", () => {
    const distances = new Map([[relationKey("Poznań Główny", "Warszawa Centralna"), 310]]);
    const s = summarizeTrains(
      [
        train({ date: "2026-01-05", distanceKm: 300 }),
        train({ date: "2026-03-10", distanceKm: null }),
        train({ date: "2026-03-11", from: "Mosina", to: "Poznań Główny", distanceKm: null }),
      ],
      2026,
      distances
    );
    expect(s.rides).toBe(3);
    expect(s.km).toBe(610);
    expect(s.ridesWithoutKm).toBe(1);
    expect(s.topRoutes[0]).toEqual({ route: "Poznań Główny → Warszawa Centralna", count: 2 });
    expect(s.byMonth[0]).toBe(1);
    expect(s.byMonth[2]).toBe(2);
  });

  it("do opóźnień bierze tylko przejazdy z zapisanym wynikiem", () => {
    const s = summarizeTrains(
      [
        train({ finalRecordedAt: "2026-03-10T10:00:00Z", finalDelay: 0 }),
        train({ finalRecordedAt: "2026-03-11T10:00:00Z", finalDelay: 42 }),
        train({ finalDelay: 120 }),
      ],
      2026
    );
    expect(s.measured).toBe(2);
    expect(s.onTime).toBe(1);
    expect(s.averageDelay).toBe(21);
    expect(s.worst?.delay).toBe(42);
  });

  it("rok bez opóźnień nie wskazuje najgorszego przejazdu", () => {
    const s = summarizeTrains([train({ finalRecordedAt: "2026-03-10T10:00:00Z", finalDelay: 0 })], 2026);
    expect(s.worst).toBeNull();
    expect(s.averageDelay).toBe(0);
  });
});

describe("yearChange", () => {
  it("bez roku poprzedniego nie liczy zmiany", () => {
    expect(yearChange(10, 0)).toBeNull();
    expect(yearChange(12, 10)).toBeCloseTo(20);
    expect(yearChange(8, 10)).toBeCloseTo(-20);
  });
});
