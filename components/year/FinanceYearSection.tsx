// components/year/FinanceYearSection.tsx
//
// Podsumowanie roku dla modułu Finanse: sumy, struktura przychodów i wydatków według kategorii,
// struktura miesięczna wydatków i wypisane transakcje z kategorii wskazanych w ustawieniach
// (Ustawienia → Finanse → „Kategorie wypisywane w podsumowaniu roku”). Liczby: lib/yearSummary/finance.ts.

import { useLoadFailure } from "@/hooks/useLoadFailure";
import { formatDatePl } from "@/lib/dateUtils";
import React from "react";
import { Wallet } from "lucide-react";
import { useTransactions } from "@/hooks/db/useFinance";
import { useBudgetCategories } from "@/hooks/db/useBudgetCategories";
import { useSettings } from "@/hooks/db/useSettings";
import { summarizeFinance } from "@/lib/yearSummary/finance";
import { formatPln } from "@/lib/finance";
import { Change, MonthChart, ShareList, StatTile } from "./YearParts";
import { SkeletonList } from "@/components/ui/Skeleton";

const FINANCE_QUERIES = ["transactions", "budget-categories"];
const SHOWN_CATEGORIES = 8;

export default function FinanceYearSection({ year }: Readonly<{ year: number }>) {
  const { settings } = useSettings();
  const current = useTransactions({ from: `${year}-01-01`, to: `${year}-12-31` });
  const previous = useTransactions({ from: `${year - 1}-01-01`, to: `${year - 1}-12-31` });
  const categories = useBudgetCategories(year);
  const previousCategories = useBudgetCategories(year - 1);

  // Komunikat o awarii jest na górze strony (pages/year.tsx).
  const { failed } = useLoadFailure(FINANCE_QUERIES);
  if (failed) return null;
  if (current.loading) return <SkeletonList count={3} variant="row" />;

  const hasPrevious = previous.transactions.length > 0;
  const summary = summarizeFinance({
    year,
    transactions: current.transactions,
    categories: categories.categories,
    previousTransactions: hasPrevious ? previous.transactions : undefined,
    previousCategories: previousCategories.categories,
    listedCategories: settings.year_report_categories ?? [],
  });

  if (current.transactions.length === 0) {
    return <p className="text-sm text-text-secondary">Brak transakcji w {year} roku.</p>;
  }

  // Co pokazać w miejscu listy transakcji: prośbę o wskazanie kategorii, informację o braku
  // transakcji albo samą listę.
  let listedState: "no-categories" | "empty" | "listed" = "listed";
  if ((settings.year_report_categories ?? []).length === 0) listedState = "no-categories";
  else if (summary.listed.length === 0) listedState = "empty";

  // Podpis wykresu: sam rok albo rok z poprzednim, gdy jest z czym porównywać.
  const comparedYears = hasPrevious ? `${year} i ${year - 1}` : String(year);

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <Wallet className="h-5 w-5 text-primary" aria-hidden="true" />
        Finanse {year}
      </h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Przychody" value={formatPln(summary.income)}>
          {summary.previous && (
            <Change
              percent={
                summary.previous.income === 0
                  ? null
                  : ((summary.income - summary.previous.income) / summary.previous.income) * 100
              }
            />
          )}
        </StatTile>
        <StatTile label="Wydatki" value={formatPln(summary.expense)}>
          {summary.previous && (
            <Change
              percent={
                summary.previous.expense === 0
                  ? null
                  : ((summary.expense - summary.previous.expense) / summary.previous.expense) * 100
              }
              goodWhenLower
            />
          )}
        </StatTile>
        <StatTile label="Bilans" value={formatPln(summary.balance)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-3">
          <h3 className="mb-2 text-sm font-semibold text-text">Struktura wydatków</h3>
          <ShareList
            emptyText="Brak wydatków."
            rows={summary.expenseByCategory.slice(0, SHOWN_CATEGORIES).map((c) => ({
              name: c.name,
              value: formatPln(c.amount),
              share: c.share,
              change: c.previous === null || c.previous === 0 ? null : ((c.amount - c.previous) / c.previous) * 100,
            }))}
          />
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <h3 className="mb-2 text-sm font-semibold text-text">Struktura przychodów</h3>
          <ShareList
            emptyText="Brak przychodów."
            rows={summary.incomeByCategory.slice(0, SHOWN_CATEGORIES).map((c) => ({
              name: c.name,
              value: formatPln(c.amount),
              share: c.share,
            }))}
          />
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-3">
        <h3 className="mb-2 text-sm font-semibold text-text">Wydatki w miesiącach</h3>
        <MonthChart
          label={`Wydatki w miesiącach ${comparedYears}`}
          format={formatPln}
          bars={summary.months.map((m) => ({ month: m.month, value: m.expense, previous: m.previousExpense }))}
        />
      </div>

      <div className="rounded-xl border border-line bg-surface p-3">
        <h3 className="mb-1 text-sm font-semibold text-text">
          Wypisane kategorie
          {summary.listed.length > 0 && (
            <span className="ml-2 font-normal text-text-secondary tabular-nums">{formatPln(summary.listedTotal)}</span>
          )}
        </h3>
        {listedState === "no-categories" && (
          <p className="text-sm text-text-secondary">
            Wskaż kategorie w Ustawieniach → Finanse, żeby wypisać tu ich transakcje.
          </p>
        )}
        {listedState === "empty" && (
          <p className="text-sm text-text-secondary">Brak transakcji we wskazanych kategoriach.</p>
        )}
        {listedState === "listed" && (
          <ul className="divide-y divide-line text-sm">
            {summary.listed.map((tx) => (
              <li key={tx.id} className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  <span className="text-text-secondary tabular-nums">{formatDatePl(tx.date)}</span>{" "}
                  <span className="wrap-anywhere text-text">{tx.description || tx.category}</span>
                </span>
                <span className="shrink-0 font-semibold text-text tabular-nums">{formatPln(tx.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
