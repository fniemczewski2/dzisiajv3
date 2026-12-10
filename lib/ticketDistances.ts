// lib/ticketDistances.ts
//
// Kilometraż odcinków biletów z przesiadką: bilet podaje tylko sumę dla całej trasy. Odcinek dostaje
// odległość z innego biletu na tej samej relacji (w dowolnym kierunku); jedyny nieznany odcinek – resztę
// z sumy.

export interface DistanceLeg {
  from_station: string;
  to_station: string;
  distance_km: number | null;
}

export interface DistanceTicket {
  /** Nazwa do ostrzeżeń (plik PDF). */
  name: string;
  /** Odległość taryfowa całego biletu. */
  totalKm: number | null;
  legs: DistanceLeg[];
}

const relation = (leg: DistanceLeg) =>
  [leg.from_station, leg.to_station]
    .map((s) => s.toLowerCase())
    .sort((a, b) => a.localeCompare(b, "pl"))
    .join("|");

/** Najczęstsza wartość; przy remisie – pierwsza. Pusta lista daje 0 (brak danych o odległości). */
function mostCommon(values: number[]): number {
  if (values.length === 0) return 0;
  const count = (v: number) => values.filter((x) => x === v).length;
  return values.reduce((best, v) => (count(v) > count(best) ? v : best), values[0]);
}

/** Ostrzeżenia o relacjach, dla których bilety podają różne odległości. */
function conflictWarnings(known: ReadonlyMap<string, number[]>): string[] {
  const warnings: string[] = [];
  for (const [key, values] of known) {
    const distinct = [...new Set(values)];
    if (distinct.length > 1) {
      warnings.push(`${key}: różne odległości na biletach (${distinct.join(", ")} km), użyta ${mostCommon(values)}`);
    }
  }
  return warnings;
}

/** Ostrzeżenia o biletach, których nie udało się rozliczyć do końca. */
function ticketWarnings(connections: readonly DistanceTicket[]): string[] {
  const warnings: string[] = [];
  for (const ticket of connections) {
    const missing = ticket.legs.filter((l) => !l.distance_km).length;
    const sum = ticket.legs.reduce((total, l) => total + (l.distance_km ?? 0), 0);
    if (missing > 0) {
      warnings.push(`${ticket.name}: brak km dla ${missing} odcinków (suma biletu: ${ticket.totalKm ?? "?"} km)`);
    } else if (ticket.totalKm && sum !== ticket.totalKm) {
      warnings.push(`${ticket.name}: odcinki dają ${sum} km, bilet ${ticket.totalKm} km`);
    }
  }
  return warnings;
}

/** Uzupełnia `distance_km` w miejscu i zwraca ostrzeżenia. */
export function fillLegDistances(tickets: DistanceTicket[]): string[] {
  const known = new Map<string, number[]>();
  const learn = (leg: DistanceLeg) => {
    if (leg.distance_km) known.set(relation(leg), [...(known.get(relation(leg)) ?? []), leg.distance_km]);
  };
  tickets.flatMap((t) => t.legs).forEach(learn);
  const warnings = conflictWarnings(known);

  const connections = tickets.filter((t) => t.legs.length > 1);
  const fillKnown = (ticket: DistanceTicket) => {
    for (const leg of ticket.legs) {
      const values = known.get(relation(leg));
      if (!leg.distance_km && values) leg.distance_km = mostCommon(values);
    }
  };

  /** Jedyny nieznany odcinek biletu dostaje resztę z sumy. Zwraca true, gdy coś uzupełniono. */
  const fillRest = (ticket: DistanceTicket): boolean => {
    fillKnown(ticket);
    const missing = ticket.legs.filter((l) => !l.distance_km);
    if (missing.length !== 1 || !ticket.totalKm) return false;
    const rest = ticket.totalKm - ticket.legs.reduce((sum, l) => sum + (l.distance_km ?? 0), 0);
    if (rest <= 0) return false;
    missing[0].distance_km = rest;
    learn(missing[0]);
    return true;
  };

  // Reszta z jednego biletu może być potrzebna w innym, stąd powtórki aż do braku zmian.
  let changed = true;
  while (changed) {
    changed = connections.map(fillRest).includes(true);
  }

  return [...warnings, ...ticketWarnings(connections)];
}
