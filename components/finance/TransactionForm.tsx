// components/finance/TransactionForm.tsx

import React, { useId, useState } from "react";
import { FormButtons } from "@/components/ui/CommonButtons";
import { getAppDate } from "@/lib/dateUtils";
import type { BudgetCategory } from "@/types/bills";
import { AmountField, CategorySelect, ProfileSelect } from "@/components/finance/FinanceFields";
import { applyRefundRules, isRefundCategory } from "@/lib/finance";
import { DEFAULT_CURRENCY, type Currency } from "@/lib/currency";
import { toPlnByDate } from "@/lib/eurRates";
import { useToast } from "@/providers/ToastProvider";
import type { FinanceProfile, NewTransaction, RecurringBill } from "@/types/finance";

interface Props {
  categories: readonly BudgetCategory[];
  bills: readonly RecurringBill[];
  profiles: readonly FinanceProfile[];
  defaultProfileId: string | null;
  defaultDate?: string;
  onSave: (tx: NewTransaction) => Promise<unknown>;
  onCancel: () => void;
}

export default function TransactionForm({
  categories,
  bills,
  profiles,
  defaultProfileId,
  defaultDate,
  onSave,
  onCancel,
}: Readonly<Props>) {
  const id = useId();
  const { toast } = useToast();
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY);
  const [date, setDate] = useState(defaultDate ?? getAppDate());
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [billId, setBillId] = useState("");
  const [profileId, setProfileId] = useState(defaultProfileId ?? "");
  const [refundFrom, setRefundFrom] = useState("");
  const [saving, setSaving] = useState(false);

  // Kategoria „Do zwrotu”: wydatek poniesiony za kogoś. Zapisujemy go jako wpływ (zwrot wróci na konto)
  // i pytamy, od kogo – rodzaj i rachunek stały przestają mieć wtedy znaczenie.
  const categoryName = categories.find((c) => c.id === categoryId)?.name ?? null;
  const refund = isRefundCategory(categoryName);

  const submit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = Number.parseFloat(amount.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) return;
    setSaving(true);
    const isIncome = kind === "income";
    // Bez kursu kwota w euro nie może trafić do budżetu – zapis przerywamy zamiast zapisywać ją jak złotówki.
    let amountPln: number;
    try {
      amountPln = await toPlnByDate(Math.round(value * 100) / 100, currency, date);
    } catch (err) {
      setSaving(false);
      toast.error(err instanceof Error ? err.message : "Nie udało się pobrać kursu EUR z NBP.", { cause: err });
      return;
    }
    const ok = await onSave(
      applyRefundRules(
        {
          date,
          amount: Math.round(value * 100) / 100,
          currency,
          amount_pln: amountPln,
          is_income: isIncome,
          description: description.trim(),
          category_id: categoryId || null,
          profile_id: profileId || null,
          // Powiązanie wybrane ręcznie – od razu „manual” (uczy kolejne miesiące).
          recurring_bill_id: !isIncome && billId ? billId : null,
          link_status: !isIncome && billId ? "manual" : null,
          source: "manual",
          import_key: null,
          refund_from: refundFrom,
        },
        categoryName
      )
    );
    setSaving(false);
    if (ok) onCancel();
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="form-card max-w-xl">
      <fieldset className="min-w-0">
        <legend className="form-label">Rodzaj:</legend>
        <div className="flex gap-2">
          {(["expense", "income"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-medium ${kind === k ? "border-text bg-text text-card" : "border-line-strong text-text-secondary"}`}
            >
              {k === "expense" ? "Wydatek" : "Wpływ"}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <AmountField id={id} value={amount} onChange={setAmount} currency={currency} onCurrencyChange={setCurrency} />
        <div>
          <label htmlFor={`${id}-date`} className="form-label">
            Data:
          </label>
          <input
            id={`${id}-date`}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field w-full"
            required
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-desc`} className="form-label">
          Opis:
        </label>
        <input
          id={`${id}-desc`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input-field"
          maxLength={300}
          placeholder="np. Biedronka, Apple"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <CategorySelect
          id={id}
          value={categoryId}
          onChange={setCategoryId}
          categories={categories}
          emptyLabel={kind === "expense" ? "Dobierz automatycznie" : "Bez kategorii"}
        />
        {refund && (
          <div>
            <label htmlFor={`${id}-refund`} className="form-label">
              Od kogo zwrot:
            </label>
            <input
              id={`${id}-refund`}
              value={refundFrom}
              onChange={(e) => setRefundFrom(e.target.value)}
              className="input-field"
              maxLength={120}
              placeholder="np. Fundacja, Ania"
            />
          </div>
        )}
        {kind === "expense" && !refund && (
          <div>
            <label htmlFor={`${id}-bill`} className="form-label">
              Rachunek stały:
            </label>
            <select
              id={`${id}-bill`}
              value={billId}
              onChange={(e) => setBillId(e.target.value)}
              className="input-field"
            >
              <option value="">Dobierz automatycznie</option>
              {bills
                .filter((b) => b.active)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </div>
        )}
        <ProfileSelect id={id} value={profileId} onChange={setProfileId} profiles={profiles} />
      </div>
      {refund && (
        <p className="text-sm text-text-secondary">Kwota zostanie zapisana jako wpływ (+), bo zwrot wróci na konto.</p>
      )}
      <FormButtons onClickClose={onCancel} loading={saving} />
    </form>
  );
}
