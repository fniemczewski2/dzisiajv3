// pages/bills/recurring.tsx
//
// Rachunki cykliczne: wszystkie reguły, także nieaktywne i te bez terminu w bieżącym miesiącu
// (widok miesięczny na /bills pokazuje tylko płatności z terminem). Dodawanie, edycja i usuwanie
// działają na tych samych funkcjach co tam – useRecurringBills.

import React, { useMemo, useState } from "react";
import { useRouter } from "next/router";
import { Wallet, Repeat } from "lucide-react";
import Seo from "@/components/ui/SEO";
import SearchBar from "@/components/ui/SearchBar";
import NoResultsState from "@/components/ui/NoResultsState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton, DeleteButton, EditButton, IconActionButton } from "@/components/ui/CommonButtons";
import RecurringBillForm from "@/components/finance/RecurringBillForm";
import ProfileSwitcher from "@/components/finance/ProfileSwitcher";
import { useBudgetCategories } from "@/hooks/db/useBudgetCategories";
import { useFinanceProfiles, useRecurringBills } from "@/hooks/db/useFinance";
import { useQuickAction } from "@/hooks/useQuickAction";
import { useFocusTarget, focusElementId } from "@/hooks/useFocusTarget";
import { describeRule } from "@/shared/recurrence";
import { formatPln } from "@/lib/finance";
import { getAppDate } from "@/lib/dateUtils";
import type { RecurringBill } from "@/types/finance";

export default function RecurringBillsPage() {
  const router = useRouter();
  const year = Number(getAppDate().slice(0, 4));
  const { categories } = useBudgetCategories(year);
  const { profiles } = useFinanceProfiles();
  const { bills, loading, saveBill, removeBill } = useRecurringBills();
  useFocusTarget(!loading);

  const [profileId, setProfileId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<RecurringBill | "new" | null>(null);
  useQuickAction({ onActionAdd: () => setEditing("new") });

  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills
      .filter((b) => !profileId || b.profile_id === profileId)
      .filter((b) => !q || b.name.toLowerCase().includes(q))
      .toSorted((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "pl"));
  }, [bills, profileId, query]);

  return (
    <>
      <Seo
        title="Rachunki cykliczne"
        description="Wszystkie reguły rachunków cyklicznych: kwota, termin i powtarzanie, razem z regułami wstrzymanymi."
        canonical="https://www.dzisiaj.fun/bills/recurring"
      />
      <div className="space-y-6 pb-20">
        <div className="flex items-center justify-between gap-4">
          <h1 className="page-title">Rachunki cykliczne</h1>
          <div className="flex items-center gap-2">
            <IconActionButton Icon={Wallet} title="Widok miesięczny" onClick={() => void router.push("/bills")} />
            {!editing && <AddButton onClick={() => setEditing("new")} />}
          </div>
        </div>

        <ProfileSwitcher profiles={profiles} value={profileId} onChange={setProfileId} />

        {editing && (
          <RecurringBillForm
            initial={editing === "new" ? null : editing}
            categories={categories}
            profiles={profiles}
            defaultProfileId={profileId}
            onSave={saveBill}
            onCancel={() => setEditing(null)}
          />
        )}

        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Szukaj rachunków…"
          resultsCount={query.trim() ? visible.length : undefined}
          resultsLabel="rachunków"
        />

        {loading && <SkeletonList count={5} variant="row" />}
        {!loading && visible.length === 0 && (
          <NoResultsState
            text="rachunków cyklicznych"
            isSearch={query.trim().length > 0}
            hint="Dodaj rachunek i ustaw w formularzu powtarzanie."
          />
        )}
        {visible.length > 0 && (
          <ul className="space-y-3" aria-label="Rachunki cykliczne">
            {visible.map((bill) => (
              <li key={bill.id} id={focusElementId(bill.id)} className="card p-4 sm:p-5">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <p className="font-medium text-text">{bill.name}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1 text-xs text-text-secondary">
                        {bill.recurrence && <Repeat className="h-3 w-3" aria-hidden="true" />}
                        {bill.recurrence ? describeRule(bill.recurrence, bill.start_date) : "Jednorazowy"}
                      </span>
                      {bill.category_id && catName.get(bill.category_id) && (
                        <span className="inline-block rounded-full border px-2 py-0.5 text-center text-xs text-text-secondary">
                          {catName.get(bill.category_id)}
                        </span>
                      )}
                      {!bill.active && (
                        <span className="inline-block rounded-full border border-line-strong px-2 py-0.5 text-xs text-text-secondary">
                          wstrzymany
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-xl font-bold tabular-nums">{formatPln(bill.amount)}</span>
                </div>
                <div className="flex flex-nowrap items-center gap-2">
                  <EditButton onClick={() => setEditing(bill)} ariaLabel={`Edytuj ${bill.name}`} />
                  <DeleteButton onClick={() => void removeBill(bill.id)} ariaLabel={`Usuń ${bill.name}`} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
