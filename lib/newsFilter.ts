// lib/newsFilter.ts
//
// Odsiew wpisów RSS, które nie są świeżymi wiadomościami. Kanały potrafią trzymać w pliku pozycje sprzed
// miesięcy, a kanały wydarzeń (np. „Miasto Poznań - wydarzenia”) wpisują w pubDate datę wydarzenia, więc
// ogłoszenie sprzed tygodni ma datę z przyszłości i przy sortowaniu malejąco trafia na samą górę listy.
// Dlatego okno jest domknięte z obu stron: [teraz − NEWS_MAX_AGE_DAYS, teraz + NEWS_MAX_FUTURE_DAYS].
// Wpis bez daty publikacji odpada razem ze starymi: nie da się stwierdzić, że jest świeży, a to on
// najczęściej jest archiwalny.

/** Ile dni wstecz uznajemy za aktualne. */
export const NEWS_MAX_AGE_DAYS = 7;

/** Tolerancja dla dat z przyszłości (rozjazd zegarów, strefy czasowe). Dalsze daty to nie wiadomości. */
export const NEWS_MAX_FUTURE_DAYS = 1;

const DAY_MS = 86_400_000;

export interface DatedItem {
  published: string | null;
}

/** Wiek wpisu w dniach; null, gdy daty nie ma albo nie da się jej odczytać. Ujemny = data z przyszłości. */
export function itemAgeDays(published: string | null, now: number): number | null {
  if (!published) return null;
  const stamp = Date.parse(published);
  if (Number.isNaN(stamp)) return null;
  return (now - stamp) / DAY_MS;
}

/** Wpisy z okna świeżości; bez czytelnej daty oraz z datą dalej niż NEWS_MAX_FUTURE_DAYS w przód odpadają. */
export function recentItems<T extends DatedItem>(
  items: readonly T[],
  now: number,
  maxAgeDays: number = NEWS_MAX_AGE_DAYS
): T[] {
  return items.filter((item) => {
    const age = itemAgeDays(item.published, now);
    return age !== null && age <= maxAgeDays && age >= -NEWS_MAX_FUTURE_DAYS;
  });
}

/** Najświeższe najpierw; przy równej dacie kolejność jest stabilna (tytuł). */
export function byNewest<T extends DatedItem & { title?: string }>(a: T, b: T): number {
  const diff = (b.published ?? "").localeCompare(a.published ?? "");
  return diff !== 0 ? diff : (a.title ?? "").localeCompare(b.title ?? "", "pl");
}

/** Po jednym (najświeższym) wpisie z każdego źródła, maksymalnie `count`; dopiero gdy źródeł jest mniej,
 *  uzupełnia listę kolejnymi wpisami z już użytych źródeł. Wejście musi być posortowane malejąco. */
export function headlinesFromDistinctSources<T extends { sourceId: string }>(
  sortedItems: readonly T[],
  count: number
): T[] {
  const used = new Set<string>();
  const picked: T[] = [];
  for (const item of sortedItems) {
    if (picked.length === count) break;
    if (used.has(item.sourceId)) continue;
    used.add(item.sourceId);
    picked.push(item);
  }
  if (picked.length < count) {
    const chosen = new Set(picked);
    for (const item of sortedItems) {
      if (picked.length === count) break;
      if (!chosen.has(item)) picked.push(item);
    }
  }
  return picked;
}
