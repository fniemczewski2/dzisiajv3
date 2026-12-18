// lib/currency.ts
//
// Waluty wpisów finansowych. Kwota jest przechowywana w walucie wpisu (`amount` + `currency`), a obok niej
// równowartość w złotych (`amount_pln`) – to ona wchodzi do limitów kategorii, budżetu i prognoz, bo
// sumowanie kwot w różnych walutach nie ma sensu. Przelicznik to kurs średni NBP (tabela A) z dnia operacji;
// pobiera go serwer (lib/server/nbp.ts), tutaj jest tylko arytmetyka i formatowanie.

/** Waluty obsługiwane we wpisach finansowych. */
export const CURRENCIES = ["PLN", "EUR"] as const;

export type Currency = (typeof CURRENCIES)[number];

export const DEFAULT_CURRENCY: Currency = "PLN";

function isCurrency(value: unknown): value is Currency {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);
}

/** Waluta z dowolnego zapisu („eur”, „EUR ”, „€”); DEFAULT_CURRENCY, gdy nie rozpoznano. */
export function toCurrency(value: unknown): Currency {
  const raw = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (raw === "€") return "EUR";
  return isCurrency(raw) ? raw : DEFAULT_CURRENCY;
}

/** Waluta rozpoznana w tekście kwoty („12,34 EUR”, „€12,34”, „12,34 zł”); null, gdy brak oznaczenia. */
export function currencyInText(text: string): Currency | null {
  const t = text.toUpperCase();
  if (t.includes("EUR") || t.includes("€")) return "EUR";
  if (t.includes("PLN") || t.includes("ZŁ") || t.includes("ZL")) return "PLN";
  return null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Równowartość w złotych. Dla PLN kurs jest pomijany (1:1), dla EUR wymagany jest dodatni kurs –
 * bez niego zwracamy null, żeby zamiast cichego błędu w budżecie wymusić decyzję wywołującego.
 */
export function toPln(amount: number, currency: Currency, rate: number | null): number | null {
  if (currency === "PLN") return round2(amount);
  if (rate === null || !Number.isFinite(rate) || rate <= 0) return null;
  return round2(amount * rate);
}

export interface MoneyRow {
  amount: number;
  /** Waluta wpisu; wiersze z bazy mają tu zwykły tekst, stąd luźniejszy typ. */
  currency?: string | null;
  amount_pln?: number | null;
}

export interface CurrencyTotals {
  /** Suma równowartości w złotych – wszystkie wpisy, niezależnie od waluty. */
  pln: number;
  /** Suma kwot wpisów w EUR, w euro (bez przeliczania). */
  eur: number;
  /** Ile wpisów było w EUR – zero znaczy, że sumy EUR nie ma po co pokazywać. */
  eurCount: number;
}

/** Równowartość wpisu w złotych: `amount_pln`, a gdy go brak – kwota w PLN albo 0 dla waluty obcej. */
export function plnValue(row: MoneyRow): number {
  if (row.amount_pln !== null && row.amount_pln !== undefined) return Number(row.amount_pln);
  return toCurrency(row.currency) === "PLN" ? Number(row.amount) : 0;
}

/** Sumy do podsumowań: złotówkowa (z przelicznikiem) i osobno euro. */
export function sumByCurrency(rows: readonly MoneyRow[]): CurrencyTotals {
  let pln = 0;
  let eur = 0;
  let eurCount = 0;
  for (const row of rows) {
    pln += plnValue(row);
    if (toCurrency(row.currency) === "EUR") {
      eur += Number(row.amount);
      eurCount += 1;
    }
  }
  return { pln: round2(pln), eur: round2(eur), eurCount };
}

export function formatMoney(value: number, currency: Currency = DEFAULT_CURRENCY): string {
  return value.toLocaleString("pl-PL", { style: "currency", currency, minimumFractionDigits: 2 });
}

/** „123,45 zł (z czego 20,00 € po kursie NBP)” – dopisek pokazujemy tylko, gdy w sumie są wpisy w EUR. */
export function formatTotals(totals: CurrencyTotals): string {
  const pln = formatMoney(totals.pln);
  return totals.eurCount === 0 ? pln : `${pln} (w tym ${formatMoney(totals.eur, "EUR")})`;
}
