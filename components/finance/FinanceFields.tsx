// components/finance/FinanceFields.tsx
//
// Pola wspólne formularzy transakcji i płatności cyklicznych.

import { CURRENCIES, type Currency } from "@/lib/currency";
import type { BudgetCategory } from "@/types/bills";
import type { FinanceProfile } from "@/types/finance";

/**
 * Kwota z wyborem waluty. Kwota w euro jest przeliczana na złote kursem NBP z dnia operacji dopiero przy
 * zapisie (lib/eurRates.ts) – w formularzu widać tę, którą wpisał użytkownik.
 */
export function AmountField({
  id,
  value,
  onChange,
  currency,
  onCurrencyChange,
}: Readonly<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  currency: Currency;
  onCurrencyChange: (c: Currency) => void;
}>) {
  return (
    <div>
      <label htmlFor={`${id}-amount`} className="form-label">
        Kwota:
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-amount`}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="input-field"
          placeholder="0,00"
          required
        />
        <select
          aria-label="Waluta"
          value={currency}
          onChange={(e) => onCurrencyChange(e.target.value as Currency)}
          className="input-field w-24 shrink-0"
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function CategorySelect({
  id,
  value,
  onChange,
  categories,
  emptyLabel = "Bez kategorii",
}: Readonly<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  categories: readonly BudgetCategory[];
  emptyLabel?: string;
}>) {
  return (
    <div>
      <label htmlFor={`${id}-cat`} className="form-label">
        Kategoria:
      </label>
      <select id={`${id}-cat`} value={value} onChange={(e) => onChange(e.target.value)} className="input-field">
        <option value="">{emptyLabel}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Wybór profilu finansowego – pokazywany tylko, gdy użytkownik ma profile. */
export function ProfileSelect({
  id,
  value,
  onChange,
  profiles,
}: Readonly<{ id: string; value: string; onChange: (v: string) => void; profiles: readonly FinanceProfile[] }>) {
  if (profiles.length === 0) return null;
  return (
    <div>
      <label htmlFor={`${id}-profile`} className="form-label">
        Profil:
      </label>
      <select id={`${id}-profile`} value={value} onChange={(e) => onChange(e.target.value)} className="input-field">
        <option value="">Bez profilu</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}
