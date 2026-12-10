// lib/yearSummary/trains.ts
//
// Podsumowanie roku dla modułu Pociągi: trasy, kilometry, opóźnienia, punktualność, rozkład miesięczny
// i porównanie z rokiem poprzednim. Czyste funkcje – dane pobiera components/year/TrainsYearSection.tsx.
//
// Kilometry: wprost z przejazdu (user_trains.distance_km, docelowo z biletu). Przejazd bez tej liczby
// dostaje odległość z innego przejazdu tej samej relacji (bez względu na kierunek – trasa ma tę samą
// długość w obie strony). Przejazdy, dla których żadnego biletu z kilometrami nie ma, są liczone osobno,
// żeby suma nie udawała kompletnej.

import type { TrackedTrain } from "@/types/transport";

/** Opóźnienie od tylu minut uznajemy za spóźnienie (próg PKP dla statystyk punktualności). */
export const PUNCTUALITY_THRESHOLD_MIN = 5;

const clean = (value: string) => value.trim().replaceAll(/\s+/g, " ");

/** Klucz trasy z kierunkiem – do liczenia najczęstszych przejazdów. */
export function routeKey(from: string, to: string): string {
  return `${clean(from)} → ${clean(to)}`;
}

/** Klucz relacji bez kierunku – do przypisania odległości. */
export function relationKey(from: string, to: string): string {
  return [clean(from).toLocaleLowerCase("pl"), clean(to).toLocaleLowerCase("pl")]
    .sort((a, b) => a.localeCompare(b, "pl"))
    .join("|");
}

/** Odległości znane z przejazdów: relacja → kilometry (przy rozbieżnościach największa wartość). */
export function knownDistances(trains: readonly TrackedTrain[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of trains) {
    const km = t.distanceKm ?? null;
    if (km === null || km <= 0) continue;
    const key = relationKey(t.from, t.to);
    out.set(key, Math.max(out.get(key) ?? 0, km));
  }
  return out;
}

export interface RouteCount {
  route: string;
  count: number;
}

export interface TrainsYear {
  year: number;
  rides: number;
  /** Suma kilometrów z przejazdów, dla których odległość jest znana. */
  km: number;
  /** Przejazdy bez odległości (własnej i z innego biletu tej relacji). */
  ridesWithoutKm: number;
  topRoutes: RouteCount[];
  topTrains: RouteCount[];
  /** Przejazdy z zapisanym wynikiem (finalRecordedAt) – tylko one wchodzą do statystyk opóźnień. */
  measured: number;
  onTime: number;
  averageDelay: number | null;
  worst: { label: string; date: string; delay: number } | null;
  /** Liczba przejazdów w kolejnych miesiącach (indeks 0 = styczeń). */
  byMonth: number[];
}

const topOf = (counts: Map<string, number>, limit: number): RouteCount[] =>
  [...counts.entries()]
    .map(([route, count]) => ({ route, count }))
    .sort((a, b) => b.count - a.count || a.route.localeCompare(b.route, "pl"))
    .slice(0, limit);

/**
 * Podsumowanie przejazdów z jednego roku. `distances` pozwala dołożyć odległości z innych lat –
 * bilet z tej samej relacji sprzed roku jest tak samo dobrym źródłem długości trasy.
 */
export function summarizeTrains(
  trains: readonly TrackedTrain[],
  year: number,
  distances: ReadonlyMap<string, number> = new Map(),
  topLimit = 5
): TrainsYear {
  const routes = new Map<string, number>();
  const names = new Map<string, number>();
  const byMonth = Array.from({ length: 12 }, () => 0);
  let km = 0;
  let ridesWithoutKm = 0;
  let measured = 0;
  let onTime = 0;
  let delaySum = 0;
  // Obiekt zamiast zmiennej: wartość ustawia funkcja poniżej, a TypeScript nie śledzi przypisań z domknięcia.
  const worst: { value: TrainsYear["worst"] } = { value: null };

  /** Przejazd z zapisanym wynikiem: opóźnienie wchodzi do statystyk punktualności. */
  const countDelay = (t: TrackedTrain, label: string) => {
    const delay = t.finalDelay ?? 0;
    measured += 1;
    delaySum += delay;
    if (delay <= PUNCTUALITY_THRESHOLD_MIN) onTime += 1;
    if (!worst.value || delay > worst.value.delay) worst.value = { label, date: t.date, delay };
  };

  for (const t of trains) {
    const route = routeKey(t.from, t.to);
    routes.set(route, (routes.get(route) ?? 0) + 1);
    const name = clean(`${t.trainNumber} ${t.trainName}`);
    if (name) names.set(name, (names.get(name) ?? 0) + 1);

    const month = Number(t.date.slice(5, 7)) - 1;
    if (month >= 0 && month < 12) byMonth[month] += 1;

    const distance = t.distanceKm ?? distances.get(relationKey(t.from, t.to)) ?? null;
    if (distance && distance > 0) km += distance;
    else ridesWithoutKm += 1;

    if (t.finalRecordedAt) countDelay(t, name || t.trainNumber);
  }

  return {
    year,
    rides: trains.length,
    km,
    ridesWithoutKm,
    topRoutes: topOf(routes, topLimit),
    topTrains: topOf(names, topLimit),
    measured,
    onTime,
    averageDelay: measured === 0 ? null : delaySum / measured,
    worst: worst.value && worst.value.delay > 0 ? worst.value : null,
    byMonth,
  };
}

/** Zmiana rok do roku w procentach; null, gdy rok poprzedni nie ma z czym porównać. */
export function yearChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
