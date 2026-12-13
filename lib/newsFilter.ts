// lib/newsFilter.ts
//
// Odsiew starych wpisów RSS. Kanały potrafią trzymać w pliku pozycje sprzed miesięcy, a plan dnia i
// moduł Wiadomości mają pokazywać to, co aktualne. Wpis bez daty publikacji odpada razem ze starymi:
// nie da się stwierdzić, że jest świeży, a to on najczęściej jest archiwalny.

/** Ile dni wstecz uznajemy za aktualne. */
export const NEWS_MAX_AGE_DAYS = 7;

const DAY_MS = 86_400_000;

export interface DatedItem {
  published: string | null;
}

/** Wiek wpisu w dniach; null, gdy daty nie ma albo nie da się jej odczytać. */
export function itemAgeDays(published: string | null, now: number): number | null {
  if (!published) return null;
  const stamp = Date.parse(published);
  if (Number.isNaN(stamp)) return null;
  return (now - stamp) / DAY_MS;
}

/** Wpisy nie starsze niż `maxAgeDays`; wpisy bez czytelnej daty odpadają. Data z przyszłości przechodzi. */
export function recentItems<T extends DatedItem>(
  items: readonly T[],
  now: number,
  maxAgeDays: number = NEWS_MAX_AGE_DAYS
): T[] {
  return items.filter((item) => {
    const age = itemAgeDays(item.published, now);
    return age !== null && age <= maxAgeDays;
  });
}
