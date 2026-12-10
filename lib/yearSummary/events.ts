// lib/yearSummary/events.ts
//
// Podsumowanie roku dla Kalendarza: liczba wydarzeń, rozkład na miesiące i dni tygodnia oraz podział
// na kategorie. Czyste funkcje – dane pobiera hooks/db/useYearExtras.ts.
//
// Czas zapisujemy jako czas lokalny z sufiksem „+00”, więc datę bierzemy z pierwszych 10 znaków,
// zamiast parsować wartość do Date (patrz lib/dateUtils.ts).

export interface EventYearRow {
  start_time: string;
  category: string | null;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface EventsYear {
  total: number;
  byMonth: number[];
  /** Poniedziałek = 0. */
  byWeekday: number[];
  byCategory: NamedCount[];
  busiestMonth: number | null;
  busiestWeekday: number | null;
  /** Dzień z największą liczbą wydarzeń: data i liczba. */
  busiestDay: { date: string; count: number } | null;
}

export const WEEKDAY_NAMES = ["poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota", "niedziela"] as const;

const dateOf = (startTime: string): string => startTime.slice(0, 10);

/** Dzień tygodnia z daty „yyyy-MM-dd”, poniedziałek = 0; null dla wartości nie do odczytania. */
function weekdayIndex(date: string): number | null {
  const stamp = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(stamp)) return null;
  return (new Date(stamp).getUTCDay() + 6) % 7;
}

function topIndex(counts: readonly number[]): number | null {
  let best = -1;
  let index: number | null = null;
  counts.forEach((value, i) => {
    if (value > best) {
      best = value;
      index = i;
    }
  });
  return best > 0 ? index : null;
}

export function summarizeEvents(rows: readonly EventYearRow[]): EventsYear {
  const byMonth = Array.from({ length: 12 }, () => 0);
  const byWeekday = Array.from({ length: 7 }, () => 0);
  const categories = new Map<string, number>();
  const days = new Map<string, number>();

  for (const row of rows) {
    const date = dateOf(row.start_time);
    const month = Number(date.slice(5, 7)) - 1;
    if (month >= 0 && month < 12) byMonth[month] += 1;
    const weekday = weekdayIndex(date);
    if (weekday !== null) byWeekday[weekday] += 1;
    const name = row.category?.trim() || "Bez kategorii";
    categories.set(name, (categories.get(name) ?? 0) + 1);
    days.set(date, (days.get(date) ?? 0) + 1);
  }

  let busiestDay: { date: string; count: number } | null = null;
  for (const [date, count] of days) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
  }

  return {
    total: rows.length,
    byMonth,
    byWeekday,
    byCategory: [...categories.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl")),
    busiestMonth: topIndex(byMonth),
    busiestWeekday: topIndex(byWeekday),
    busiestDay,
  };
}
