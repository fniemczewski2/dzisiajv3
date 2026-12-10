// pages/bills/recurring.tsx
//
// Rachunki cykliczne: płatności z terminem w wybranym miesiącu, pozostałe reguły (nieaktywne i bez
// terminu) oraz prognoza na kolejny miesiąc. Filtr miesiąca i prognoza należą do tego widoku –
// strona /bills zajmuje się transakcjami.

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { addMonths, format, parseISO } from "date-fns";
import { pl } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Coins } from "lucide-react";
import Seo from "@/components/ui/SEO";
import SearchBar from "@/components/ui/SearchBar";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton, IconActionButton } from "@/components/ui/CommonButtons";
import ProfileSwitcher from "@/components/finance/ProfileSwitcher";
import RecurringBillsSection from "@/components/finance/RecurringBillsSection";
import { useBudgetCategories } from "@/hooks/db/useBudgetCategories";
import { useFinanceProfiles, useRecurringBills, useTransactions } from "@/hooks/db/useFinance";
import { useQuickAction } from "@/hooks/useQuickAction";
import { useFocusTarget } from "@/hooks/useFocusTarget";
import { getAppDate } from "@/lib/dateUtils";
import { monthRange, nextMonthKey } from "@/lib/finance";

const monthLabel = (key: string) => format(parseISO(`${key}-01`), "LLLL yyyy", { locale: pl });

export default function RecurringBillsPage() {
  const router = useRouter();
  const [monthKey, setMonthKey] = useState(getAppDate().slice(0, 7));
  const [profileId, setProfileId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const year = Number(monthKey.slice(0, 4));
  const { from, to } = monthRange(monthKey);

  const { categories, loading: catsLoading } = useBudgetCategories(year);
  const { profiles } = useFinanceProfiles();
  const { bills, loading: billsLoading, saveBill, removeBill } = useRecurringBills();
  const tx = useTransactions({ from, to });
  useFocusTarget(!billsLoading);

  const [quickAdd, setQuickAdd] = useState(0);
  useQuickAction({ onActionAdd: () => setQuickAdd((n) => n + 1) });

  const inProfile = useCallback(
    <T extends { profile_id: string | null }>(x: T) => !profileId || x.profile_id === profileId,
    [profileId]
  );
  // Wyszukiwarka zawęża reguły; prognoza i lista miesiąca liczą się z tego samego zbioru.
  const visibleBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills.filter(inProfile).filter((b) => !q || b.name.toLowerCase().includes(q));
  }, [bills, inProfile, query]);
  const visibleTx = useMemo(() => tx.transactions.filter(inProfile), [tx.transactions, inProfile]);

  const shiftMonth = (delta: number) => setMonthKey((k) => format(addMonths(parseISO(`${k}-01`), delta), "yyyy-MM"));
  const loading = catsLoading || billsLoading || tx.loading;

  return (
    <>
      <Seo
        title="Rachunki cykliczne"
        description="Płatności cykliczne z terminami w wybranym miesiącu, reguły wstrzymane i prognoza na kolejny miesiąc."
        canonical="https://www.dzisiaj.fun/bills/recurring"
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Rachunki cykliczne</h1>
        <div className="flex items-center gap-2">
          <IconActionButton Icon={Coins} title="Transakcje" onClick={() => void router.push("/bills")} />
          <AddButton onClick={() => setQuickAdd((n) => n + 1)} />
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

      <div className="mb-4">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Szukaj rachunków…"
          resultsCount={query.trim() ? visibleBills.length : undefined}
          resultsLabel="rachunków"
        />
      </div>

      {loading ? (
        <SkeletonList count={5} variant="row" />
      ) : (
        <RecurringBillsSection
          bills={visibleBills}
          monthKey={monthKey}
          monthLabel={monthLabel(monthKey)}
          nextMonthLabel={monthLabel(nextMonthKey(monthKey))}
          transactions={visibleTx}
          categories={categories}
          profiles={profiles}
          profileId={profileId}
          onSave={saveBill}
          onRemove={(id) => void removeBill(id)}
          addSignal={quickAdd}
        />
      )}
    </>
  );
}
