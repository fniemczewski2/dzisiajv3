// components/finance/RecurringBillsSection.tsx

import { focusElementId } from "@/hooks/useFocusTarget";
import React, { useId, useMemo } from "react";
import { CheckCircle2, Clock, Repeat, TriangleAlert, type LucideIcon } from "lucide-react";
import { describeRule } from "@/shared/recurrence";
import { billMonthStatus, forecastMonth, formatPln, nextMonthKey, type BillStatus } from "@/lib/finance";
import { formatMoney, plnValue, toCurrency } from "@/lib/currency";
import { getAppDate } from "@/lib/dateUtils";
import { sortByBillOrder, type BillSort } from "@/lib/billSort";
import RecurringBillForm from "./RecurringBillForm";
import type { BudgetCategory } from "@/types/bills";
import type { FinanceProfile, RecurringBill, Transaction } from "@/types/finance";
import { ConfirmButton, DeleteButton, EditButton, UndoButton } from "../ui/CommonButtons";

interface Props {
  bills: readonly RecurringBill[];
  monthKey: string;
  monthLabel: string;
  nextMonthLabel: string;
  transactions: readonly Transaction[];
  categories: readonly BudgetCategory[];
  /** Nazwy kategorii (także z poprzedniego roku). */
  categoryNames?: ReadonlyMap<string, string>;
  sort?: BillSort;
  profiles: readonly FinanceProfile[];
  profileId: string | null;
  onSave: (bill: Omit<RecurringBill, "id" | "user_id"> & { id?: string }) => Promise<unknown>;
  onRemove: (id: string) => void;
  /** Oznaczenie miesiąca jako opłaconego bez powiązanej transakcji (true) lub jego zdjęcie. */
  onMarkPaid: (id: string, paid: boolean) => void;
  /** Otwarty formularz: edytowany rachunek albo nowy; „Dodaj” w nagłówku strony znika na ten czas. */
  editing: RecurringBill | "new" | null;
  onEditingChange: (next: RecurringBill | "new" | null) => void;
}

const STATUS: Record<BillStatus, { icon: LucideIcon | null; label: string; className: string }> = {
  paid: { icon: CheckCircle2, label: "zapłacony", className: "bg-success-soft text-success border-success/30 " },
  pending: { icon: Clock, label: "do zapłaty", className: "bg-surface text-text-secondary border-line-strong" },
  none: { icon: null, label: "brak terminu", className: "bg-surface text-text-secondary border-line-strong" },
  overdue: { icon: TriangleAlert, label: "zaległy", className: "bg-danger-soft text-danger border-danger/30 " },
};

function StatusBadge({ status }: Readonly<{ status: BillStatus }>) {
  const { icon: Icon, label, className } = STATUS[status];
  if (!Icon) return null;
  return (
    <span title={label} className={`inline-flex h-6 w-6 items-center justify-center rounded-full border ${className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">Status: {label}</span>
    </span>
  );
}

const short = (d: string) => d.split("-").reverse().slice(0, 2).join(".");

export default function RecurringBillsSection(props: Readonly<Props>) {
  const {
    bills,
    monthKey,
    nextMonthLabel,
    transactions,
    categories,
    categoryNames,
    sort = "date_asc",
    profiles,
    profileId,
    onSave,
    onRemove,
    onMarkPaid,
    editing,
    onEditingChange,
  } = props;
  const id = useId();
  const today = getAppDate();
  const catName = useMemo(
    () => categoryNames ?? new Map(categories.map((c) => [c.id, c.name])),
    [categories, categoryNames]
  );

  const rows = useMemo(() => {
    const inMonth = bills
      .map((bill) => ({ bill, ...billMonthStatus(bill, monthKey, transactions, today) }))
      .filter((r) => r.bill.active && (r.dueDates.length > 0 || r.status === "paid"));
    return sortByBillOrder(inMonth, sort, (r) => ({
      date: r.dueDates[0] ?? "9999",
      amount: r.status === "paid" ? r.paid : plnValue(r.bill),
      category: r.bill.category_id ? (catName.get(r.bill.category_id) ?? null) : null,
    }));
  }, [bills, monthKey, transactions, today, sort, catName]);
  // Reguły bez terminu nie mają daty – sortowanie po dacie zostawia kolejność alfabetyczną.
  const inactiveOrOther = sortByBillOrder(
    bills.filter((b) => !rows.some((r) => r.bill.id === b.id)),
    sort,
    (b) => ({
      date: "",
      amount: plnValue(b),
      category: b.category_id ? (catName.get(b.category_id) ?? null) : null,
    })
  );
  const forecast = useMemo(() => forecastMonth(bills, nextMonthKey(monthKey)), [bills, monthKey]);
  // Suma miesiąca jest w złotych: rachunek w euro wchodzi do niej po kursie z dnia terminu (lib/currency.ts).
  const monthTotal = rows.reduce((s, r) => s + r.dueDates.length * plnValue(r.bill), 0);

  return (
    <section aria-labelledby={`${id}-h`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={`${id}-h`} className="section-title flex items-center gap-2">
          Płatności cykliczne
        </h2>
      </div>

      {editing && (
        <div className="mb-4">
          <RecurringBillForm
            key={editing === "new" ? "new" : editing.id}
            initial={editing === "new" ? null : editing}
            categories={categories}
            profiles={profiles}
            defaultProfileId={profileId}
            onSave={onSave}
            onCancel={() => onEditingChange(null)}
          />
        </div>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary">Brak rachunków z terminem w tym miesiącu.</p>
      ) : (
        <div className="flex flex-col gap-4 overflow-x-auto">
          {rows.map(({ bill, status, paid, marked }) => (
            <div key={bill.id} id={focusElementId(bill.id)} className="card p-4 sm:p-5">
              <div className="mb-2 flex items-start justify-between pb-2">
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
                    <StatusBadge status={status} />
                  </div>
                </div>
                <span className="text-right text-xl font-bold">
                  {status === "paid" && paid !== plnValue(bill)
                    ? formatPln(paid)
                    : formatMoney(Number(bill.amount), toCurrency(bill.currency))}
                  {toCurrency(bill.currency) !== "PLN" && status !== "paid" && (
                    <span className="block text-xs font-normal text-text-secondary">= {formatPln(plnValue(bill))}</span>
                  )}
                </span>
              </div>
              <div className="flex flex-1 flex-nowrap items-center gap-2">
                {(status === "pending" || status === "overdue") && (
                  <ConfirmButton
                    label="Opłacony"
                    ariaLabel={`Oznacz jako opłacony: ${bill.name}`}
                    onClick={() => onMarkPaid(bill.id, true)}
                  />
                )}
                {marked && (
                  <UndoButton
                    label="Nieopłacony"
                    ariaLabel={`Zdejmij oznaczenie opłacenia: ${bill.name}`}
                    onClick={() => onMarkPaid(bill.id, false)}
                  />
                )}
                <EditButton onClick={() => onEditingChange(bill)} ariaLabel={`Edytuj ${bill.name}`} />
                <DeleteButton onClick={() => onRemove(bill.id)} ariaLabel={`Usuń ${bill.name}`} />
              </div>
            </div>
          ))}
          <div className="flex justify-between">
            <span className="pt-2 text-left font-medium text-text-secondary">Razem: </span>
            <span className="pt-2 pr-3 text-right font-semibold tabular-nums">{formatPln(monthTotal)}</span>
          </div>
        </div>
      )}

      <div className="mt-4 rounded-card border border-dashed border-line-strong p-3">
        <p className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-text">Prognoza rachunków, {nextMonthLabel}</span>
          <span className="text-lg font-semibold text-text tabular-nums">{formatPln(forecast.total)}</span>
        </p>
        {forecast.items.length > 0 && (
          <ul className="mt-1 text-sm text-text-secondary">
            {forecast.items.map((i) => (
              <li key={i.bill.id} className="flex justify-between gap-3">
                <span>
                  {i.dates.map(short).join(", ")} · {i.bill.name}
                </span>
                <span className="tabular-nums">{formatPln(i.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {inactiveOrOther.length > 0 && (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm text-text-secondary">
            Pozostałe rachunki ({inactiveOrOther.length}), bez terminu w tym miesiącu lub nieaktywne
          </summary>
          <ul className="divide-y divide-line">
            {inactiveOrOther.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-1">
                <span className={b.active ? "text-text" : "text-text-secondary line-through"}>{b.name}</span>
                <span className="flex items-center gap-1">
                  <span className="text-sm tabular-nums">{formatMoney(Number(b.amount), toCurrency(b.currency))}</span>
                  <EditButton small onClick={() => onEditingChange(b)} ariaLabel={`Edytuj ${b.name}`} />
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
