// lib/yearSummary/finance.ts
//
// Podsumowanie roku dla modułu Finanse: struktura przychodów i wydatków w podziale na kategorie,
// struktura miesięczna, wypisane transakcje z kategorii wskazanych w ustawieniach (settings.year_report_categories)
// oraz porównanie rok do roku. Czyste funkcje – dane pobiera components/year/FinanceYearSection.tsx.
//
// Kategorie budżetu są zakładane osobno dla każdego roku (budget_categories.year), więc rok do roku
// zestawiamy po nazwie kategorii, nie po identyfikatorze.

import type { BudgetCategory } from "@/types/bills";
import { plnValue } from "@/lib/currency";
import type { Transaction } from "@/types/finance";

/** Nazwa kategorii do porównań: bez wielkości liter i bez różnic w spacjach. */
export function categoryKey(name: string): string {
  return name.trim().replaceAll(/\s+/g, " ").toLocaleLowerCase("pl");
}

/** Nazwa kategorii transakcji; bez kategorii – „Bez kategorii”. */
function categoryNameOf(tx: Transaction, names: ReadonlyMap<string, string>): string {
  return (tx.category_id && names.get(tx.category_id)) || "Bez kategorii";
}

function categoryNames(categories: readonly BudgetCategory[]): Map<string, string> {
  return new Map(categories.map((c) => [c.id, c.name]));
}

export interface CategoryShare {
  name: string;
  amount: number;
  /** Udział w sumie danej strony (przychody albo wydatki) w procentach. */
  share: number;
  /** Ta sama kategoria rok wcześniej (po nazwie); null – nie było jej. */
  previous: number | null;
}

export interface MonthTotals {
  /** 0 = styczeń. */
  month: number;
  income: number;
  expense: number;
  /** Wydatki w tym samym miesiącu rok wcześniej; null – brak danych za tamten rok. */
  previousExpense: number | null;
}

export interface FinanceYear {
  year: number;
  income: number;
  expense: number;
  balance: number;
  previous: { income: number; expense: number } | null;
  incomeByCategory: CategoryShare[];
  expenseByCategory: CategoryShare[];
  months: MonthTotals[];
  /** Transakcje z kategorii wskazanych w ustawieniach, najnowsze pierwsze. */
  listed: Array<{ id: string; date: string; description: string; amount: number; category: string }>;
  listedTotal: number;
}

function sumByCategory(
  transactions: readonly Transaction[],
  names: ReadonlyMap<string, string>,
  income: boolean
): Map<string, number> {
  const out = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.is_income !== income) continue;
    const name = categoryNameOf(tx, names);
    out.set(name, (out.get(name) ?? 0) + plnValue(tx));
  }
  return out;
}

function shares(current: Map<string, number>, previous: Map<string, number> | null): CategoryShare[] {
  const total = [...current.values()].reduce((a, b) => a + b, 0);
  const prevByKey = previous ? new Map([...previous].map(([n, v]) => [categoryKey(n), v])) : null;
  return [...current.entries()]
    .map(([name, amount]) => ({
      name,
      amount,
      share: total === 0 ? 0 : (amount / total) * 100,
      previous: prevByKey ? (prevByKey.get(categoryKey(name)) ?? null) : null,
    }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "pl"));
}

function monthlyTotals(transactions: readonly Transaction[]): Array<{ income: number; expense: number }> {
  const months = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 }));
  for (const tx of transactions) {
    const month = Number(tx.date.slice(5, 7)) - 1;
    if (month < 0 || month > 11) continue;
    if (tx.is_income) months[month].income += plnValue(tx);
    else months[month].expense += plnValue(tx);
  }
  return months;
}

export interface FinanceYearInput {
  year: number;
  transactions: readonly Transaction[];
  categories: readonly BudgetCategory[];
  /** Rok poprzedni; brak danych – porównania są pomijane. */
  previousTransactions?: readonly Transaction[];
  previousCategories?: readonly BudgetCategory[];
  /** Nazwy kategorii, których transakcje mają zostać wypisane (settings.year_report_categories). */
  listedCategories?: readonly string[];
}

export function summarizeFinance(input: FinanceYearInput): FinanceYear {
  const { year, transactions, categories, previousTransactions, previousCategories, listedCategories } = input;
  const names = categoryNames(categories);
  const hasPrevious = Array.isArray(previousTransactions);
  const prevNames = categoryNames(previousCategories ?? []);
  const prev = previousTransactions ?? [];

  const income = transactions.filter((t) => t.is_income).reduce((a, t) => a + plnValue(t), 0);
  const expense = transactions.filter((t) => !t.is_income).reduce((a, t) => a + plnValue(t), 0);

  const monthsNow = monthlyTotals(transactions);
  const monthsPrev = hasPrevious ? monthlyTotals(prev) : null;

  const wanted = new Set((listedCategories ?? []).map(categoryKey));
  const listed = transactions
    .filter((t) => !t.is_income && wanted.has(categoryKey(categoryNameOf(t, names))))
    .map((t) => ({
      id: t.id,
      date: t.date,
      description: t.description,
      amount: plnValue(t),
      category: categoryNameOf(t, names),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    year,
    income,
    expense,
    balance: income - expense,
    previous: hasPrevious
      ? {
          income: prev.filter((t) => t.is_income).reduce((a, t) => a + plnValue(t), 0),
          expense: prev.filter((t) => !t.is_income).reduce((a, t) => a + plnValue(t), 0),
        }
      : null,
    incomeByCategory: shares(
      sumByCategory(transactions, names, true),
      hasPrevious ? sumByCategory(prev, prevNames, true) : null
    ),
    expenseByCategory: shares(
      sumByCategory(transactions, names, false),
      hasPrevious ? sumByCategory(prev, prevNames, false) : null
    ),
    months: monthsNow.map((m, month) => ({
      month,
      income: m.income,
      expense: m.expense,
      previousExpense: monthsPrev ? monthsPrev[month].expense : null,
    })),
    listed,
    listedTotal: listed.reduce((a, t) => a + t.amount, 0),
  };
}
