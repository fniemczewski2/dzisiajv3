// lib/eurRates.ts
//
// Kursy EUR/PLN po stronie przeglądarki: pytanie idzie do /api/finance/eur-rate (serwer trzyma wyniki
// w pamięci i odpytuje NBP), bo kwota w euro bez kursu nie może trafić do budżetu. Kurs z minionego dnia
// jest niezmienny, więc raz pobrany zostaje w pamięci karty do końca sesji.

import type { EurRateResponse } from "@/pages/api/finance/eur-rate";
import type { EurRate } from "@/lib/server/nbp";
import { toPln, type Currency } from "@/lib/currency";

/** Ile dat mieści jedno żądanie – tyle samo, ile przyjmuje endpoint. */
const BATCH = 40;

const cache = new Map<string, EurRate>();

/** Kursy na podane dni. Rzuca błąd, gdy serwer nie zwróci kursu – wywołujący ma pokazać komunikat. */
export async function fetchEurRates(dates: readonly string[]): Promise<Map<string, EurRate>> {
  const missing = [...new Set(dates)].filter((d) => !cache.has(d));
  for (let i = 0; i < missing.length; i += BATCH) {
    const chunk = missing.slice(i, i + BATCH);
    const res = await fetch(`/api/finance/eur-rate?dates=${encodeURIComponent(chunk.join(","))}`);
    const body = (await res.json().catch(() => ({}))) as Partial<EurRateResponse> & { error?: string };
    if (!res.ok) throw new Error(body.error ?? "Nie udało się pobrać kursu EUR z NBP.");
    for (const [date, rate] of Object.entries(body.rates ?? {})) cache.set(date, rate);
  }
  const out = new Map<string, EurRate>();
  for (const date of dates) {
    const rate = cache.get(date);
    if (!rate) throw new Error("Nie udało się pobrać kursu EUR z NBP.");
    out.set(date, rate);
  }
  return out;
}

/** Równowartość w złotych dla jednej kwoty; dla PLN nie pyta o kurs. */
export async function toPlnByDate(amount: number, currency: Currency, date: string): Promise<number> {
  if (currency === "PLN") return toPln(amount, currency, null) as number;
  const rates = await fetchEurRates([date]);
  const value = toPln(amount, currency, rates.get(date)?.rate ?? null);
  if (value === null) throw new Error("Nie udało się pobrać kursu EUR z NBP.");
  return value;
}
