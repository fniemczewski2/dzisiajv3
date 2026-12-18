// lib/server/nbp.ts
//
// Kurs średni EUR/PLN z NBP (tabela A) na dzień operacji. NBP publikuje tabelę tylko w dni robocze, więc dla
// soboty, niedzieli i świąt bierzemy ostatni ogłoszony kurs nie późniejszy niż szukany dzień – tak samo, jak
// przelicza się przychód w walucie obcej (art. 11a ust. 1 ustawy o PIT: kurs z ostatniego dnia roboczego
// poprzedzającego dzień uzyskania przychodu; dla samego dnia operacji kurs z tego dnia jest już ogłoszony).
//
// Zapytanie idzie na zakres dat, bo pojedynczy dzień wolny zwraca 404. Wyniki trzymamy w pamięci: kurs
// z minionego dnia jest niezmienny, więc raz pobrany zostaje do końca życia procesu.

import { SERVER_TTL_MS, TIMEOUTS_MS } from "@/config/server";

/** Ile dni wstecz szukamy ostatniej tabeli (najdłuższa przerwa świąteczna w Polsce to kilka dni). */
const LOOKBACK_DAYS = 10;

const API = "https://api.nbp.pl/api/exchangerates/rates/a/eur";

export interface EurRate {
  /** Kurs średni EUR/PLN. */
  rate: number;
  /** Dzień, z którego pochodzi tabela (może być wcześniejszy niż pytany, gdy pytany był wolny). */
  effectiveDate: string;
}

interface NbpRatesResponse {
  rates?: { effectiveDate?: string; mid?: number }[];
}

/** Dzień „yyyy-MM-dd” przesunięty o `days` (arytmetyka w UTC – chodzi o samą datę). */
function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

const cache = new Map<string, { at: number; value: EurRate }>();

/** Kurs z minionego dnia jest ostateczny; dla dnia dzisiejszego odświeżamy co SERVER_TTL_MS.nbpRate. */
function isFinalFor(day: string, today: string): boolean {
  return day < today;
}

/**
 * Kurs EUR/PLN na dany dzień. Rzuca błąd, gdy data jest niepoprawna albo NBP nie odpowiada –
 * wywołujący ma pokazać to użytkownikowi, a nie zapisać kwotę po zmyślonym kursie.
 */
export async function getEurRate(day: string, today: string): Promise<EurRate> {
  if (!isDay(day)) throw new Error("Nieprawidłowa data.");
  // Kursu na przyszłość nie ma – dla daty późniejszej niż dziś bierzemy ostatni ogłoszony.
  const target = day > today ? today : day;

  const hit = cache.get(target);
  if (hit && (isFinalFor(target, today) || Date.now() - hit.at < SERVER_TTL_MS.nbpRate)) return hit.value;

  const url = `${API}/${shiftDay(target, -LOOKBACK_DAYS)}/${target}/?format=json`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUTS_MS.nbp),
  });
  if (!res.ok) throw new Error(`NBP odpowiedział kodem ${res.status}.`);
  const body = (await res.json()) as NbpRatesResponse;
  const last = body.rates?.at(-1);
  if (!last?.mid || !last.effectiveDate) throw new Error("NBP nie podał kursu dla tej daty.");

  const value: EurRate = { rate: last.mid, effectiveDate: last.effectiveDate };
  if (cache.size > 500) cache.clear();
  cache.set(target, { at: Date.now(), value });
  return value;
}
