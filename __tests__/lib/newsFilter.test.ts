// __tests__/lib/newsFilter.test.ts

import { describe, it, expect } from "vitest";
import {
  byNewest,
  headlinesFromDistinctSources,
  itemAgeDays,
  recentItems,
  NEWS_MAX_AGE_DAYS,
  NEWS_MAX_FUTURE_DAYS,
} from "@/lib/newsFilter";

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

  it("data z przyszłości w granicach tolerancji przechodzi (rozjazd zegarów, strefa czasowa)", () => {
    expect(recentItems([{ published: daysAgo(-0.5) }], NOW)).toHaveLength(1);
    expect(NEWS_MAX_FUTURE_DAYS).toBe(1);
  });

  it("odrzuca kanał wydarzeń z datą wydarzenia w pubDate", () => {
    const items = [{ published: daysAgo(-95) }, { published: daysAgo(-33) }, { published: daysAgo(2) }];
    expect(recentItems(items, NOW)).toEqual([{ published: daysAgo(2) }]);
  });

  it("limit wieku można zmienić", () => {
    expect(recentItems([{ published: daysAgo(10) }], NOW, 14)).toHaveLength(1);
    expect(NEWS_MAX_AGE_DAYS).toBe(7);
  });
});

describe("byNewest", () => {
  it("układa najświeższe na górze", () => {
    const items = [{ published: daysAgo(5) }, { published: daysAgo(1) }, { published: daysAgo(3) }];
    expect(items.toSorted(byNewest)).toEqual([
      { published: daysAgo(1) },
      { published: daysAgo(3) },
      { published: daysAgo(5) },
    ]);
  });

  it("przy równej dacie porządkuje po tytule (stabilny wynik)", () => {
    const items = [
      { published: daysAgo(1), title: "Ostrzeżenie" },
      { published: daysAgo(1), title: "Awaria" },
    ];
    expect(items.toSorted(byNewest).map((i) => i.title)).toEqual(["Awaria", "Ostrzeżenie"]);
  });
});

describe("headlinesFromDistinctSources", () => {
  const item = (sourceId: string, n: number) => ({ sourceId, id: `${sourceId}${n}` });

  it("bierze po jednym najświeższym wpisie z różnych źródeł", () => {
    const sorted = [item("a", 1), item("a", 2), item("b", 1), item("a", 3), item("c", 1)];
    expect(headlinesFromDistinctSources(sorted, 3).map((i) => i.id)).toEqual(["a1", "b1", "c1"]);
  });

  it("uzupełnia listę, gdy źródeł jest mniej niż miejsc", () => {
    const sorted = [item("a", 1), item("b", 1), item("a", 2), item("a", 3)];
    expect(headlinesFromDistinctSources(sorted, 3).map((i) => i.id)).toEqual(["a1", "b1", "a2"]);
  });

  it("krótsza lista niż limit nie jest dopełniana powtórkami", () => {
    expect(headlinesFromDistinctSources([item("a", 1)], 3)).toHaveLength(1);
  });
});
