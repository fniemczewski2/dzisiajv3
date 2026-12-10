// __tests__/lib/obsidianLetters.test.ts

import { describe, it, expect } from "vitest";
import { looksLikePdf, readLetterCreate, readLetterPatch, toObsidianLetter, isValidDay } from "@/lib/obsidianLetters";
import type { Letter } from "@/types/letters";

const TODAY = "2026-12-07";

describe("readLetterCreate", () => {
  it("UDIP: domyślna data dziś i termin 14 dni z przesunięciem na dzień roboczy", () => {
    const r = readLetterCreate(
      { category: "UDIP", recipient: "Prezydent Miasta Poznania", description: "Budżet" },
      TODAY
    );
    expect(r).toMatchObject({ category: "UDIP", issue_date: TODAY, response_date: "2026-12-21", category_code: null });
  });

  it("termin liczony od daty złożenia, gdy podana", () => {
    const r = readLetterCreate(
      { category: "UDIP", recipient: "X", issue_date: "2026-12-01", sent_date: "2026-12-07", status: "wysłane" },
      TODAY
    );
    expect(r).toMatchObject({ issue_date: "2026-12-01", sent_date: "2026-12-07", response_date: "2026-12-21" });
  });

  it("zawiadomienie o przestępstwie: 6 tygodni (art. 306 § 3 KPK)", () => {
    const r = readLetterCreate(
      { category: "Przestępstwo", recipient: "Prokuratura Rejonowa w Śremie", issue_date: "2026-11-04" },
      TODAY
    );
    expect(r).toMatchObject({ response_date: "2026-12-16" });
  });

  it("jawny termin ma pierwszeństwo, recompute liczy od nowa", () => {
    const base = { category: "Skarga", recipient: "Rada Miasta Poznania", issue_date: "2026-02-02" };
    expect(readLetterCreate({ ...base, response_date: "2026-04-01" }, TODAY)).toMatchObject({
      response_date: "2026-04-01",
    });
    expect(readLetterCreate({ ...base, response_date: "2026-04-01", recompute: true }, TODAY)).toMatchObject({
      response_date: "2026-03-02",
    });
  });

  it("„Inne” wymaga nazwy i kodu; numer rejestracyjny tylko dla wykroczeń drogowych", () => {
    expect(readLetterCreate({ category: "Inne", recipient: "X" }, TODAY)).toHaveProperty("error");
    expect(
      readLetterCreate({ category: "Inne", category_other: "Petycja", category_code: "p", recipient: "X" }, TODAY)
    ).toMatchObject({ category_code: "P", category_other: "Petycja", response_date: null });
    expect(
      readLetterCreate({ category: "Wniosek", recipient: "X", license_plate_number: "PO 12345" }, TODAY)
    ).toMatchObject({ license_plate_number: null });
    expect(
      readLetterCreate({ category: "Wykroczenie drogowe", recipient: "X", license_plate_number: "PO 12345" }, TODAY)
    ).toMatchObject({ license_plate_number: "PO 12345" });
  });

  it("odrzuca złą kategorię, datę i pustego adresata", () => {
    expect(readLetterCreate({ category: "Petycja", recipient: "X" }, TODAY)).toHaveProperty("error");
    expect(readLetterCreate({ category: "UDIP", recipient: "X", issue_date: "2026-02-31" }, TODAY)).toHaveProperty(
      "error"
    );
    expect(readLetterCreate({ category: "UDIP", recipient: "  " }, TODAY)).toHaveProperty("error");
  });
});

describe("readLetterPatch", () => {
  const current = { category: "UDIP" as const, issue_date: "2026-12-01", sent_date: null, term_id: null };

  it("wysłanie: data złożenia i status; termin od daty złożenia, sygnatura (data pisma) bez zmian", () => {
    expect(readLetterPatch({ sent_date: "2026-12-07", status: "wysłane", recompute: true }, current)).toEqual({
      sent_date: "2026-12-07",
      status: "wysłane",
      response_date: "2026-12-21",
    });
  });

  it("recompute bez daty złożenia liczy od daty pisma; wariant terminu z bazy", () => {
    expect(readLetterPatch({ recompute: true }, current)).toEqual({ response_date: "2026-12-15" });
    expect(readLetterPatch({ recompute: true }, { ...current, term_id: "udip-2m" })).toEqual({
      response_date: "2027-02-01",
    });
  });

  it("pola wspólne z Obsidianem: listy, teksty, status; błędne wartości odrzucone", () => {
    expect(
      readLetterPatch(
        { title: "WNIOSEK", case_number: "", enclosures: [" Pełnomocnictwo ", ""], copies_to: null },
        current
      )
    ).toEqual({ title: "WNIOSEK", case_number: null, enclosures: ["Pełnomocnictwo"], copies_to: [] });
    expect(readLetterPatch({ status: "archiwum" }, current)).toHaveProperty("error");
    expect(readLetterPatch({ term_id: "kpa-237" }, current)).toHaveProperty("error");
    expect(readLetterPatch({ enclosures: "a" }, current)).toHaveProperty("error");
  });

  it("pusta zmiana i zła data to błąd", () => {
    expect(readLetterPatch({}, current)).toHaveProperty("error");
    expect(readLetterPatch({ issue_date: "07.12.2026" }, current)).toHaveProperty("error");
  });
});

describe("toObsidianLetter", () => {
  it("liczy załączniki pisma według rodzaju", () => {
    const letter = {
      id: "a",
      user_id: "u",
      category: "UDIP",
      signature: "1.12.2026.U",
      updated_at: "x",
      enclosures: null,
    } as unknown as Letter;
    const dto = toObsidianLetter(letter, [
      { letter_id: "a", kind: "letter" },
      { letter_id: "a", kind: "response" },
      { letter_id: "a", kind: "response" },
      { letter_id: "b", kind: "letter" },
    ]);
    expect(dto.attachments).toEqual({ letter: 1, response: 2 });
    expect(dto).not.toHaveProperty("user_id");
  });
});

describe("pomocnicze", () => {
  it("rozpoznaje PDF po nagłówku", () => {
    expect(looksLikePdf(new TextEncoder().encode("%PDF-1.7\n"))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode("<html>"))).toBe(false);
  });
  it("sprawdza istnienie daty", () => {
    expect(isValidDay("2026-02-28")).toBe(true);
    expect(isValidDay("2026-02-29")).toBe(false);
  });
});
