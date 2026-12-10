// __tests__/lib/billSplit.test.ts

import { describe, it, expect } from "vitest";
import { BILL_SPLIT_SUBJECT, buildMailtoHref, formatBillSplit, splitBill } from "@/lib/billSplit";

describe("formatBillSplit", () => {
  it("zawiera temat, sumę, udziały i procenty; bez dochodów", () => {
    const text = formatBillSplit({ total: 2000, share1: 1200, share2: 800 });
    expect(text).toBe(
      [BILL_SPLIT_SUBJECT, "Suma kosztów: 2000.00 zł", "Osoba 1: 1200.00 zł (60%)", "Osoba 2: 800.00 zł (40%)"].join(
        "\n"
      )
    );
    expect(text).not.toMatch(/netto|brutto|PIT|ZUS/i);
  });

  it("zero kosztów nie daje NaN w procentach", () => {
    const text = formatBillSplit({ total: 0, share1: 0, share2: 0 });
    expect(text).toContain("Osoba 1: 0.00 zł (0%)");
    expect(text).not.toContain("NaN");
  });

  it("zaokrągla kwoty do groszy", () => {
    expect(formatBillSplit({ total: 100, share1: 33.333, share2: 66.667 })).toContain("Osoba 2: 66.67 zł (67%)");
  });
});

describe("buildMailtoHref", () => {
  it("koduje temat i treść, także znaki nowej linii i polskie litery", () => {
    const href = buildMailtoHref("Podział kosztów", "Suma: 100.00 zł\nOsoba 1: 50 zł");
    expect(href.startsWith("mailto:?subject=")).toBe(true);
    const params = new URL(href).searchParams;
    expect(params.get("subject")).toBe("Podział kosztów");
    expect(params.get("body")).toBe("Suma: 100.00 zł\nOsoba 1: 50 zł");
  });
});

describe("splitBill", () => {
  const base = { total: 1000, netIncome1: 7000, netIncome2: 3000, maxDifferencePercent: null };

  it("domyślnie 60% po równo, 40% według dochodów", () => {
    // 600 zł po równo (300/300) + 400 zł w proporcji 70/30 → 580 i 420.
    expect(splitBill({ ...base, equalPercent: 60 })).toEqual({ share1: 580, share2: 420, capped: false });
  });

  it("100% po równo ignoruje dochody, 0% dzieli wyłącznie według nich", () => {
    expect(splitBill({ ...base, equalPercent: 100 })).toMatchObject({ share1: 500, share2: 500 });
    expect(splitBill({ ...base, equalPercent: 0 })).toMatchObject({ share1: 700, share2: 300 });
  });

  it("zerowe dochody obu osób dzielą całość po równo", () => {
    expect(
      splitBill({ total: 1000, netIncome1: 0, netIncome2: 0, equalPercent: 0, maxDifferencePercent: null })
    ).toMatchObject({ share1: 500, share2: 500 });
  });

  it("limit różnicy ściąga udziały ku połowie i zachowuje sumę", () => {
    const r = splitBill({ ...base, equalPercent: 0, maxDifferencePercent: 20 });
    expect(r).toEqual({ share1: 600, share2: 400, capped: true });
    expect(r.share1 + r.share2).toBe(1000);
  });

  it("limit nieprzekroczony niczego nie zmienia", () => {
    expect(splitBill({ ...base, equalPercent: 60, maxDifferencePercent: 20 })).toEqual({
      share1: 580,
      share2: 420,
      capped: false,
    });
  });

  it("limit działa też wtedy, gdy więcej zarabia osoba druga", () => {
    const r = splitBill({ total: 1000, netIncome1: 3000, netIncome2: 7000, equalPercent: 0, maxDifferencePercent: 10 });
    expect(r).toEqual({ share1: 450, share2: 550, capped: true });
  });

  it("limit 0% wyrównuje udziały", () => {
    expect(splitBill({ ...base, equalPercent: 0, maxDifferencePercent: 0 })).toMatchObject({
      share1: 500,
      share2: 500,
      capped: true,
    });
  });

  it("procenty spoza zakresu są przycinane", () => {
    expect(splitBill({ ...base, equalPercent: 140 })).toMatchObject({ share1: 500, share2: 500 });
    expect(splitBill({ ...base, equalPercent: -20 })).toMatchObject({ share1: 700, share2: 300 });
  });

  it("ujemna suma (nadpłata większa od kosztów) nie psuje limitu", () => {
    const r = splitBill({ total: -200, netIncome1: 7000, netIncome2: 3000, equalPercent: 0, maxDifferencePercent: 10 });
    expect(r.share1 + r.share2).toBeCloseTo(-200);
    expect(Math.abs(r.share1 - r.share2)).toBeCloseTo(20);
  });
});
