// __tests__/lib/trainCompensation.test.ts

import { describe, expect, it } from "vitest";
import { compensationTaskDueDate, compensationTaskTitle, qualifiesForCompensation } from "@/lib/trainCompensation";

const train = {
  trainNumber: "IC 3806",
  trainName: "ZEFIR",
  date: "2026-12-08",
  from: "Wrocław Główny",
  to: "Poznań Główny",
};

describe("qualifiesForCompensation", () => {
  it("próg to równe 60 minut", () => {
    expect(qualifiesForCompensation(59)).toBe(false);
    expect(qualifiesForCompensation(60)).toBe(true);
    expect(qualifiesForCompensation(125)).toBe(true);
  });

  it("brak danych i przyjazd przed czasem nie uprawniają", () => {
    expect(qualifiesForCompensation(null)).toBe(false);
    expect(qualifiesForCompensation(undefined)).toBe(false);
    expect(qualifiesForCompensation(-5)).toBe(false);
  });
});

describe("compensationTaskTitle", () => {
  it("zawiera pociąg, trasę i opóźnienie", () => {
    expect(compensationTaskTitle(train, 75)).toBe(
      "Wniosek o odszkodowanie: IC 3806 ZEFIR Wrocław Główny - Poznań Główny, opóźnienie 75 min"
    );
  });

  it("pociąg bez nazwy nie zostawia podwójnych spacji", () => {
    expect(compensationTaskTitle({ ...train, trainName: "" }, 60)).toContain("IC 3806 Wrocław Główny");
  });
});

describe("compensationTaskDueDate", () => {
  it("termin wypada tydzień po przejeździe", () => {
    expect(compensationTaskDueDate("2026-12-08")).toBe("2026-12-15");
  });

  it("przejazd pod koniec roku przechodzi na kolejny", () => {
    expect(compensationTaskDueDate("2026-12-29")).toBe("2027-01-05");
  });

  it("nieprawidłowa data zwraca wejście, zamiast psuć zadanie", () => {
    expect(compensationTaskDueDate("brak")).toBe("brak");
  });
});
