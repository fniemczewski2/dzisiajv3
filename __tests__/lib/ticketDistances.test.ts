// __tests__/lib/ticketDistances.test.ts

import { describe, expect, it } from "vitest";
import { fillLegDistances, type DistanceTicket } from "@/lib/ticketDistances";

const leg = (from_station: string, to_station: string, distance_km: number | null = null) => ({
  from_station,
  to_station,
  distance_km,
});
const ticket = (totalKm: number, ...legs: ReturnType<typeof leg>[]): DistanceTicket => ({ name: "t", totalKm, legs });
const km = (t: DistanceTicket) => t.legs.map((l) => l.distance_km);

describe("fillLegDistances", () => {
  it("bierze odległość z biletu w przeciwnym kierunku, resztę wylicza z sumy", () => {
    const connection = ticket(428, leg("Kraków", "Wrocław"), leg("Wrocław", "Poznań"));
    expect(fillLegDistances([ticket(165, leg("Poznań", "Wrocław", 165)), connection])).toEqual([]);
    expect(km(connection)).toEqual([263, 165]);
  });

  it("wykorzystuje wynik z jednego biletu łączonego w drugim", () => {
    const second = ticket(300, leg("B", "C"), leg("C", "D"));
    const first = ticket(250, leg("A", "B", null), leg("B", "C"));
    fillLegDistances([ticket(100, leg("A", "B", 100)), second, first]);
    expect(km(first)).toEqual([100, 150]);
    expect(km(second)).toEqual([150, 150]);
  });

  it("bez danych zostawia null i ostrzega", () => {
    const connection = ticket(428, leg("Kraków", "Wrocław"), leg("Wrocław", "Poznań"));
    expect(fillLegDistances([connection])).toHaveLength(1);
    expect(km(connection)).toEqual([null, null]);
  });

  it("ostrzega, gdy odcinki nie sumują się do odległości biletu", () => {
    const connection = ticket(300, leg("A", "B"), leg("B", "C"));
    const warnings = fillLegDistances([ticket(100, leg("A", "B", 100)), ticket(150, leg("B", "C", 150)), connection]);
    expect(warnings).toEqual(["t: odcinki dają 250 km, bilet 300 km"]);
  });
});
