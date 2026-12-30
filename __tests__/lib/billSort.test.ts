// __tests__/lib/billSort.test.ts

import { describe, expect, it } from "vitest";
import { categoryCounts, matchesCategory, resolveBillSort, sortByBillOrder, NO_CATEGORY } from "@/lib/billSort";

const items = [
  { id: "a", date: "2026-12-05", amount: 50, category: "Dom" },
  { id: "b", date: "2026-12-20", amount: 10, category: null },
  { id: "c", date: "2026-12-10", amount: 200, category: "Auto" },
];
const ids = (sort: Parameters<typeof sortByBillOrder>[1]) =>
  sortByBillOrder(items, sort, (i) => i)
    .map((i) => i.id)
    .join("");

describe("billSort", () => {
  it("sortuje po dacie, kwocie i kategorii", () => {
    expect(ids("date_asc")).toBe("acb");
    expect(ids("date_desc")).toBe("bca");
    expect(ids("amount_asc")).toBe("bac");
    expect(ids("amount_desc")).toBe("cab");
    expect(ids("category")).toBe("cab");
  });

  it("dawne „month” zamienia na domyślne sortowanie widoku", () => {
    expect(resolveBillSort("month", "date_desc")).toBe("date_desc");
    expect(resolveBillSort(null, "date_asc")).toBe("date_asc");
    expect(resolveBillSort("amount_asc", "date_asc")).toBe("amount_asc");
  });

  it("filtruje po kategorii, także bez kategorii", () => {
    expect(categoryCounts([...items.map((i) => i.category), "Dom"])).toEqual([
      ["Auto", 1],
      ["Dom", 2],
      [NO_CATEGORY, 1],
    ]);
    expect(matchesCategory(null, NO_CATEGORY)).toBe(true);
    expect(matchesCategory("Dom", "Auto")).toBe(false);
    expect(matchesCategory("Dom", "")).toBe(true);
  });
});
