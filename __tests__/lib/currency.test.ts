// __tests__/lib/currency.test.ts

import { describe, it, expect } from "vitest";
import {
  currencyInText,
  formatTotals,
  plnValue,
  sumByCurrency,
  toCurrency,
  toPln,
  DEFAULT_CURRENCY,
} from "@/lib/currency";

describe("toCurrency", () => {
  it("rozpoznaje zapisy waluty, resztę sprowadza do złotych", () => {
    expect(toCurrency("eur")).toBe("EUR");
    expect(toCurrency(" EUR ")).toBe("EUR");
    expect(toCurrency("€")).toBe("EUR");
    expect(toCurrency("USD")).toBe(DEFAULT_CURRENCY);
    expect(toCurrency(null)).toBe("PLN");
  });
});

describe("currencyInText", () => {
  it("czyta oznaczenie z kwoty", () => {
    expect(currencyInText("12,34 EUR")).toBe("EUR");
    expect(currencyInText("€12,34")).toBe("EUR");
    expect(currencyInText("-1 234,50 zł")).toBe("PLN");
    expect(currencyInText("-1234,50")).toBeNull();
  });
});

describe("toPln", () => {
  it("złotówki przechodzą bez kursu, euro wymaga dodatniego kursu", () => {
    expect(toPln(19.99, "PLN", null)).toBe(19.99);
    expect(toPln(20, "EUR", 4.4595)).toBe(89.19);
    expect(toPln(20, "EUR", null)).toBeNull();
    expect(toPln(20, "EUR", 0)).toBeNull();
    expect(toPln(20, "EUR", Number.NaN)).toBeNull();
  });
});

describe("plnValue i sumByCurrency", () => {
  const rows = [
    { amount: 100, currency: "PLN", amount_pln: 100 },
    { amount: 20, currency: "EUR", amount_pln: 89.19 },
    { amount: 5, currency: "EUR", amount_pln: 22.3 },
  ];

  it("równowartość bierze z amount_pln", () => {
    expect(plnValue(rows[1])).toBe(89.19);
  });

  it("wiersz bez amount_pln: złotówki z amount, waluta obca bez przelicznika to zero", () => {
    expect(plnValue({ amount: 10, currency: "PLN" })).toBe(10);
    expect(plnValue({ amount: 10, currency: "EUR" })).toBe(0);
  });

  it("suma w złotych obejmuje wszystko, suma euro tylko wpisy w euro", () => {
    expect(sumByCurrency(rows)).toEqual({ pln: 211.49, eur: 25, eurCount: 2 });
    expect(sumByCurrency([rows[0]])).toEqual({ pln: 100, eur: 0, eurCount: 0 });
  });

  it("opis sumy pomija euro, gdy go nie ma", () => {
    expect(formatTotals(sumByCurrency([rows[0]]))).not.toContain("w tym");
    expect(formatTotals(sumByCurrency(rows))).toContain("w tym");
  });
});
