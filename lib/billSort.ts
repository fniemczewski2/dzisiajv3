// lib/billSort.ts
//
// Sortowanie i filtr kategorii w Finansach (transakcje i rachunki cykliczne). Sortowanie wybiera się
// w Ustawieniach (`settings.sort_bills`), kategorię – na stronie.

export const BILL_SORT_OPTIONS = [
  ["date_desc", "Data: najnowsze"],
  ["date_asc", "Data: najstarsze"],
  ["amount_desc", "Kwota: malejąco"],
  ["amount_asc", "Kwota: rosnąco"],
  ["category", "Kategoria"],
] as const;

/**
 * Domyślna wartość ustawienia (dawne „month”): po dacie, w kierunku właściwym dla widoku –
 * transakcje od najnowszych, rachunki od najbliższego terminu.
 */
export const DEFAULT_BILL_SORT = "month";

export type BillSort = (typeof BILL_SORT_OPTIONS)[number][0];

/** Wartość filtra „pozycje bez kategorii”. */
export const NO_CATEGORY = "Bez kategorii";

/** Ustawienie z bazy → sortowanie; wartość domyślna lub nieznana daje sortowanie właściwe dla widoku. */
export function resolveBillSort<F extends string>(value: string | null | undefined, fallback: F): BillSort | F {
  return BILL_SORT_OPTIONS.some(([id]) => id === value) ? (value as BillSort) : fallback;
}

export interface BillSortKeys {
  date: string;
  /** Kwota w złotych. */
  amount: number;
  category: string | null;
}

/** Nowa, posortowana tablica; przy równych kluczach zostaje kolejność wejściowa. */
export function sortByBillOrder<T>(items: readonly T[], sort: BillSort, keys: (item: T) => BillSortKeys): T[] {
  return [...items].sort((a, b) => {
    const x = keys(a);
    const y = keys(b);
    switch (sort) {
      case "date_asc":
        return x.date.localeCompare(y.date);
      case "date_desc":
        return y.date.localeCompare(x.date);
      case "amount_asc":
        return x.amount - y.amount;
      case "amount_desc":
        return y.amount - x.amount;
      case "category":
        // Bez kategorii na końcu; w obrębie kategorii od najnowszych.
        if (!x.category !== !y.category) return x.category ? -1 : 1;
        return (x.category ?? "").localeCompare(y.category ?? "", "pl") || y.date.localeCompare(x.date);
    }
  });
}

/** Czy pozycja z kategorią `category` przechodzi filtr (pusty filtr = wszystkie). */
export function matchesCategory(category: string | null, filter: string): boolean {
  return !filter || (category ?? NO_CATEGORY) === filter;
}

/** Kategorie występujące na liście wraz z liczbą pozycji, alfabetycznie; „Bez kategorii” na końcu. */
export function categoryCounts(categories: ReadonlyArray<string | null>): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const c of categories) counts.set(c ?? NO_CATEGORY, (counts.get(c ?? NO_CATEGORY) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => {
    if (a === NO_CATEGORY || b === NO_CATEGORY) return a === NO_CATEGORY ? 1 : -1;
    return a.localeCompare(b, "pl");
  });
}
