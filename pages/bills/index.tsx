// pages/bills/index.tsx
//
// Finanse: miesięczne wydatki i wpływy, z wyborem profilu, miesiąca i wyszukiwarką.
// Płatności cykliczne wraz z prognozą mają własny widok (/bills/recurring).

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { addMonths, format, parseISO } from "date-fns";
import { pl } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import Seo from "@/components/ui/SEO";
import SearchBar from "@/components/ui/SearchBar";
import { AddButton, IconActionButton } from "@/components/ui/CommonButtons";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonList } from "@/components/ui/Skeleton";
import ProfileSwitcher from "@/components/finance/ProfileSwitcher";
import TransactionsSection from "@/components/finance/TransactionsSection";
import { useFocusTarget } from "@/hooks/useFocusTarget";
import LastImportInfo from "@/components/finance/LastImportInfo";
import { useBudgetCategories } from "@/hooks/db/useBudgetCategories";
import { useCategoryNameMap, useFinanceProfiles, useRecurringBills, useTransactions } from "@/hooks/db/useFinance";
import { useQuickAction } from "@/hooks/useQuickAction";
import FinanceFilters from "@/components/finance/FinanceFilters";
import { useSettings } from "@/hooks/db/useSettings";
import { categoryCounts, matchesCategory, resolveBillSort, sortByBillOrder } from "@/lib/billSort";
import { getAppDate } from "@/lib/dateUtils";
import { monthRange } from "@/lib/finance";
import { plnValue } from "@/lib/currency";
import type { NewTransaction } from "@/types/finance";

const monthLabel = (key: string) => format(parseISO(`${key}-01`), "LLLL yyyy", { locale: pl });

export default function FinancePage() {
  const router = useRouter();
  const [monthKey, setMonthKey] = useState(getAppDate().slice(0, 7));
  const [profileId, setProfileId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const year = Number(monthKey.slice(0, 4));
  const { from, to } = monthRange(monthKey);

  const { categories, loading: catsLoading } = useBudgetCategories(year);
  const { categories: previousYearCategories } = useBudgetCategories(year - 1);
  const categoryNames = useCategoryNameMap(categories, previousYearCategories);
  const { profiles } = useFinanceProfiles();
  // Reguły cykliczne wciąż są potrzebne: transakcja może się do nich dowiązać i stąd biorą się sugestie.
  const { bills, loading: billsLoading } = useRecurringBills();
  const tx = useTransactions({ from, to });
  // ?focus=<id> z powiązania $nazwa: transakcje są na tej stronie, reguły cykliczne na /bills/recurring.
  useFocusTarget(!billsLoading && !tx.loading);

  const [adding, setAdding] = useState(false);
  useQuickAction({ onActionAdd: () => setAdding(true) });

  // Filtr profilu: „Wszystkie” pokazuje wszystko, profil – tylko swoje pozycje.
  const inProfile = useCallback(
    <T extends { profile_id: string | null }>(x: T) => !profileId || x.profile_id === profileId,
    [profileId]
  );
  const [category, setCategory] = useState("");
  const { settings } = useSettings();
  const sort = resolveBillSort(settings.sort_bills, "date_desc");
  const categoryOf = useCallback(
    (t: { category_id: string | null }) =>
      t.category_id ? (categoryNames.get(t.category_id) ?? "Inna kategoria") : null,
    [categoryNames]
  );
  const profileTx = useMemo(() => tx.transactions.filter(inProfile), [tx.transactions, inProfile]);
  const counts = useMemo(() => categoryCounts(profileTx.map(categoryOf)), [profileTx, categoryOf]);
  // Kategoria, której nie ma na liście (inny miesiąc lub profil), działa jak „Wszystkie”.
  const activeCategory = counts.some(([name]) => name === category) ? category : "";
  // Wyszukiwarka działa na opisie transakcji – kategorię i płatność widać w karcie po rozwinięciu.
  const visibleTx = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = profileTx.filter(
      (t) => matchesCategory(categoryOf(t), activeCategory) && (!q || t.description.toLowerCase().includes(q))
    );
    return sortByBillOrder(matching, sort, (t) => ({ date: t.date, amount: plnValue(t), category: categoryOf(t) }));
  }, [profileTx, categoryOf, activeCategory, query, sort]);

  const addWithSuggestions = async (t: NewTransaction) => {
    const history = await tx.loadHistory();
    return tx.addTransaction(tx.withSuggestions(t, bills, history, categories, categoryNames));
  };

  const shiftMonth = (delta: number) => setMonthKey((k) => format(addMonths(parseISO(`${k}-01`), delta), "yyyy-MM"));
  const loading = catsLoading || billsLoading || tx.loading;

  return (
    <>
      <Seo
        title="Finanse"
        description="Miesięczne wydatki i wpływy z podsumowaniem, kategoriami i importem wyciągu CSV."
        canonical="https://www.dzisiaj.fun/bills"
      />
      <div className="page-column">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="page-title">Finanse</h1>
          <div className="flex items-center gap-2">
            <IconActionButton
              Icon={Repeat}
              title="Rachunki cykliczne"
              onClick={() => void router.push("/bills/recurring")}
            />
            {!adding && <AddButton onClick={() => setAdding(true)} />}
          </div>
        </div>
        <div className="card mx-auto mb-4 flex w-fit items-center p-1">
          <button
            onClick={() => shiftMonth(-1)}
            className="rounded-xl bg-transparent p-2 text-text-secondary transition-colors hover:bg-surface hover:text-text sm:p-2.5"
            type="button"
            title="Poprzedni miesiąc"
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>

          <h2 className="period-title">{monthLabel(monthKey)}</h2>

          <button
            onClick={() => shiftMonth(1)}
            className="rounded-xl bg-transparent p-2 text-text-secondary transition-colors hover:bg-surface hover:text-text sm:p-2.5"
            type="button"
            title="Następny miesiąc"
            aria-label="Następny miesiąc"
          >
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
        </div>

        <ProfileSwitcher profiles={profiles} value={profileId} onChange={setProfileId} />

        <FinanceFilters counts={counts} category={activeCategory} onChange={setCategory} />
        <div className="mb-4">
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder="Szukaj transakcji…"
            resultsCount={query.trim() ? visibleTx.length : undefined}
            resultsLabel="transakcji"
          />
        </div>

        <LoadGate
          queries={["transactions", "recurring-bills", "budget-categories"]}
          message="Nie udało się pobrać finansów."
        >
          {loading ? (
            <SkeletonList count={6} variant="row" />
          ) : (
            <div className="space-y-6">
              <LastImportInfo />
              <TransactionsSection
                adding={adding}
                onCloseForm={() => setAdding(false)}
                monthLabel={monthLabel(monthKey)}
                monthFrom={from}
                transactions={visibleTx}
                categories={categories}
                categoryNames={categoryNames}
                bills={bills}
                profiles={profiles}
                profileId={profileId}
                onAdd={addWithSuggestions}
                onUpdate={(id, patch) => void tx.updateTransaction(id, patch)}
                onLink={(id, billId) => void tx.linkToBill(id, billId)}
                onRemove={(id) => void tx.removeTransaction(id)}
                csv={{
                  loadHistory: tx.loadHistory,
                  loadForDedup: tx.loadForDedup,
                  withSuggestions: tx.withSuggestions,
                  importTransactions: tx.importTransactions,
                }}
              />
            </div>
          )}
        </LoadGate>
      </div>
    </>
  );
}
