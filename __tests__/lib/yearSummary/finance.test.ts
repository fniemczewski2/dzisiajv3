// __tests__/lib/yearSummary/finance.test.ts

import { describe, expect, it } from "vitest";
import { categoryKey, summarizeFinance } from "@/lib/yearSummary/finance";
import type { BudgetCategory } from "@/types/bills";
import type { Transaction } from "@/types/finance";

const cat = (id: string, name: string, year: number): BudgetCategory =>
  ({ id, user_id: "u", year, name, monthly_amounts: [], is_monthly: true, sort_order: 0 }) as BudgetCategory;

const tx = (over: Partial<Transaction>): Transaction =>
  ({
    id: Math.random().toString(),
    user_id: "u",
    profile_id: null,
    date: "2026-03-10",
    amount: 100,
    is_income: false,
    description: "opis",
    category_id: null,
    recurring_bill_id: null,
    link_status: null,
    source: "manual",
    import_key: null,
    ...over,
  }) as Transaction;

const CATS_2026 = [cat("a", "Majątkowe", 2026), cat("b", "Jedzenie", 2026)];
const CATS_2025 = [cat("x", "majątkowe", 2025), cat("y", "Jedzenie", 2025)];

describe("categoryKey", () => {
  it("pomija wielkość liter i nadmiarowe spacje", () => {
    expect(categoryKey("  Majątkowe ")).toBe(categoryKey("majątkowe"));
  });
});

describe("summarizeFinance", () => {
  it("liczy sumy, udziały i bilans", () => {
    const s = summarizeFinance({
      year: 2026,
      categories: CATS_2026,
      transactions: [
        tx({ amount: 1000, is_income: true, category_id: null }),
        tx({ amount: 300, category_id: "a" }),
        tx({ amount: 100, category_id: "b" }),
      ],
    });
    expect(s.income).toBe(1000);
    expect(s.expense).toBe(400);
    expect(s.balance).toBe(600);
    expect(s.expenseByCategory[0]).toMatchObject({ name: "Majątkowe", amount: 300, share: 75 });
    expect(s.expenseByCategory[1].share).toBe(25);
    expect(s.previous).toBeNull();
  });

  it("rok do roku zestawia kategorie po nazwie, mimo innych identyfikatorów", () => {
    const s = summarizeFinance({
      year: 2026,
      categories: CATS_2026,
      transactions: [tx({ amount: 300, category_id: "a" })],
      previousCategories: CATS_2025,
      previousTransactions: [tx({ date: "2025-03-10", amount: 200, category_id: "x" })],
    });
    expect(s.previous).toEqual({ income: 0, expense: 200 });
    expect(s.expenseByCategory[0].previous).toBe(200);
    expect(s.months[2].previousExpense).toBe(200);
  });

  it("wypisuje transakcje tylko ze wskazanych kategorii, najnowsze pierwsze", () => {
    const s = summarizeFinance({
      year: 2026,
      categories: CATS_2026,
      transactions: [
        tx({ date: "2026-01-02", amount: 500, category_id: "a", description: "rower" }),
        tx({ date: "2026-05-02", amount: 900, category_id: "a", description: "laptop" }),
        tx({ date: "2026-05-03", amount: 40, category_id: "b", description: "obiad" }),
        tx({ date: "2026-05-04", amount: 70, category_id: "a", is_income: true, description: "sprzedaż" }),
      ],
      listedCategories: ["majątkowe"],
    });
    expect(s.listed.map((t) => t.description)).toEqual(["laptop", "rower"]);
    expect(s.listedTotal).toBe(1400);
  });

  it("transakcja bez kategorii trafia do „Bez kategorii”", () => {
    const s = summarizeFinance({ year: 2026, categories: CATS_2026, transactions: [tx({ amount: 50 })] });
    expect(s.expenseByCategory[0].name).toBe("Bez kategorii");
  });
});
