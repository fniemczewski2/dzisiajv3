// __tests__/lib/newsFilter.test.ts

import { describe, it, expect } from "vitest";
import { itemAgeDays, recentItems, NEWS_MAX_AGE_DAYS } from "@/lib/newsFilter";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe("itemAgeDays", () => {
  it("liczy wiek w dniach", () => {
    expect(itemAgeDays(daysAgo(3), NOW)).toBeCloseTo(3, 5);
  });

  it("brak daty i data nie do odczytania dają null", () => {
    expect(itemAgeDays(null, NOW)).toBeNull();
    expect(itemAgeDays("wczoraj", NOW)).toBeNull();
  });
});

describe("recentItems", () => {
  it("zostawia wpisy z ostatnich siedmiu dni", () => {
    const items = [{ published: daysAgo(1) }, { published: daysAgo(6.9) }, { published: daysAgo(8) }];
    expect(recentItems(items, NOW)).toHaveLength(2);
  });

  it("odrzuca wpisy bez daty", () => {
    expect(recentItems([{ published: null }], NOW)).toEqual([]);
  });

  it("data z przyszłości przechodzi (błędna strefa w kanale)", () => {
    expect(recentItems([{ published: daysAgo(-1) }], NOW)).toHaveLength(1);
  });

  it("limit wieku można zmienić", () => {
    expect(recentItems([{ published: daysAgo(10) }], NOW, 14)).toHaveLength(1);
    expect(NEWS_MAX_AGE_DAYS).toBe(7);
  });
});
