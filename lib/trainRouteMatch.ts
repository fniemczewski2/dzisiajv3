// lib/trainRouteMatch.ts
//
// Dopasowanie pociągu z biletu do kursu w rozkładzie PKP PLK.
// Pociągi międzynarodowe mają dwa numery (np. 3-cyfrowy międzynarodowy i 4–5-cyfrowy krajowy),
// a na bilecie bywa ten, którego PLK nie zna. Wtedy szukamy kursu po stacji wyjazdu i godzinie odjazdu.

import type { Route } from "@/types/pkpplk";
import { normalizeStationName } from "@/lib/trainRoute";

/** „HH:MM” z zapisu „HH:MM(:SS)” albo „yyyy-MM-ddTHH:MM(:SS)”; "" dla zapisu nieczytelnego. */
export function toHm(value: string | null | undefined): string {
  const m = /(?:^|[T ])(\d{1,2}):(\d{2})/.exec((value ?? "").trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
}

/** Numer krajowy kursu równy numerowi z biletu albo jego wariant (ten sam początek i nazwa). */
function findRouteByNumber(
  routes: Route[] | undefined,
  pureNumber: string,
  baseNumber: string,
  trainName: string | undefined
): Route | undefined {
  return routes?.find((train) => {
    return (
      train.nationalNumber === pureNumber ||
      (train.nationalNumber?.startsWith(baseNumber) && train.name?.toLowerCase() === trainName?.toLowerCase())
    );
  });
}

interface DepartureQuery {
  fromStationId: string;
  toStationId: string | null;
  /** Godzina odjazdu z biletu „HH:MM”. */
  departureTime: string;
  trainName?: string;
}

/** Czy kurs jedzie dalej niż stacja wyjazdu i zatrzymuje się na stacji docelowej. */
function reachesDestination(route: Route, fromStationId: string, toStationId: string): boolean {
  const ids = (route.stations ?? []).map((s) => s.stationId);
  const fromIdx = ids.indexOf(fromStationId);
  const toIdx = ids.indexOf(toStationId);
  return fromIdx >= 0 && toIdx > fromIdx;
}

/**
 * Kurs odjeżdżający ze stacji wyjazdu o podanej godzinie. Gdy pasuje kilka, zawężamy po stacji
 * docelowej, a potem po nazwie handlowej. Niejednoznaczność = brak wyniku: lepszy brak danych
 * niż status innego pociągu.
 */
export function findRouteByDeparture(routes: Route[] | undefined, query: DepartureQuery): Route | undefined {
  const wanted = toHm(query.departureTime);
  if (!wanted || !routes) return undefined;

  let candidates = routes.filter((route) => {
    const from = route.stations?.find((s) => s.stationId === query.fromStationId);
    return !!from && toHm(from.departureTime) === wanted;
  });
  if (candidates.length > 1 && query.toStationId) {
    const toId = query.toStationId;
    const narrowed = candidates.filter((r) => reachesDestination(r, query.fromStationId, toId));
    if (narrowed.length > 0) candidates = narrowed;
  }
  if (candidates.length > 1 && query.trainName) {
    const name = normalizeStationName(query.trainName);
    const narrowed = candidates.filter((r) => r.name && normalizeStationName(r.name) === name);
    if (narrowed.length > 0) candidates = narrowed;
  }
  return candidates.length === 1 ? candidates[0] : undefined;
}

/** Kurs po numerze, a gdy go brak – po stacji i godzinie odjazdu (`byDeparture` = numer z biletu nie pasował). */
export function matchRoute(
  routes: Route[] | undefined,
  numbers: { pureNumber: string; baseNumber: string },
  query: DepartureQuery
): { route: Route; byDeparture: boolean } | undefined {
  const byNumber = findRouteByNumber(routes, numbers.pureNumber, numbers.baseNumber, query.trainName);
  if (byNumber) return { route: byNumber, byDeparture: false };
  const byDeparture = findRouteByDeparture(routes, query);
  return byDeparture ? { route: byDeparture, byDeparture: true } : undefined;
}
