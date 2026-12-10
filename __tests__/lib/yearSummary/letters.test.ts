// __tests__/lib/yearSummary/letters.test.ts

import { describe, it, expect } from "vitest";
import { summarizeLetters, type LetterYearRow } from "@/lib/yearSummary/letters";

const row = (over: Partial<LetterYearRow> = {}): LetterYearRow => ({
  issue_date: "2026-03-10",
  sent_date: "2026-03-10",
  response_date: "2026-03-24",
  response_received_date: null,
  category: "UDIP",
  category_other: null,
  case_id: "c1",
  ...over,
});

describe("summarizeLetters", () => {
  it("liczy sprawy po case_id, nie po pismach", () => {
    const summary = summarizeLetters([row(), row({ case_id: "c1" }), row({ case_id: "c2" })], "2026-12-10");
    expect(summary.letters).toBe(3);
    expect(summary.cases).toBe(2);
  });

  it("dzieli pisma na terminowe, spóźnione, czekające i przeterminowane", () => {
    const summary = summarizeLetters(
      [
        row({ response_received_date: "2026-03-20" }),
        row({ response_received_date: "2026-03-30" }),
        row({ response_date: "2026-12-31" }),
        row({ response_date: "2026-01-31" }),
      ],
      "2026-12-10"
    );
    expect(summary).toMatchObject({ withTerm: 4, onTime: 1, late: 1, awaiting: 1, overdue: 1 });
  });

  it("pismo bez terminu nie wchodzi do terminowości", () => {
    const summary = summarizeLetters([row({ response_date: null })], "2026-12-10");
    expect(summary.withTerm).toBe(0);
    expect(summary.letters).toBe(1);
  });

  it("mediana czasu odpowiedzi liczy się od daty złożenia", () => {
    const summary = summarizeLetters(
      [
        row({ sent_date: "2026-03-01", response_received_date: "2026-03-11" }),
        row({ sent_date: "2026-03-01", response_received_date: "2026-03-21" }),
        row({ sent_date: "2026-03-01", response_received_date: "2026-03-31" }),
      ],
      "2026-12-10"
    );
    expect(summary.medianResponseDays).toBe(20);
  });

  it("bez daty złożenia termin biegnie od daty pisma", () => {
    const summary = summarizeLetters(
      [row({ sent_date: null, issue_date: "2026-03-01", response_received_date: "2026-03-06" })],
      "2026-12-10"
    );
    expect(summary.medianResponseDays).toBe(5);
  });

  it("kategoria „Inne” pokazuje się pod własną nazwą", () => {
    const summary = summarizeLetters([row({ category: "Inne", category_other: "Odwołanie" })], "2026-12-10");
    expect(summary.byCategory).toEqual([{ name: "Odwołanie", count: 1 }]);
  });
});
