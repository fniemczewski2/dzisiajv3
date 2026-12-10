// lib/yearSummary/progress.ts
//
// Podsumowanie roku dla modułu Postępy: wszystkie serie z liczbą dni na koniec okresu. Okres kończy się
// 31 grudnia wybranego roku albo dzisiaj, jeśli rok jeszcze trwa – inaczej bieżący rok pokazywałby dni,
// których jeszcze nie było. Czyste funkcje.

export interface StreakYearRow {
  name: string;
  start_date: string;
  icon: string | null;
}

export interface StreakYearEntry {
  name: string;
  icon: string | null;
  startDate: string;
  /** Dni od rozpoczęcia do końca okresu (dzień rozpoczęcia liczony jako pierwszy). */
  days: number;
  /** Dni serii przypadające na ten rok. */
  daysInYear: number;
  startedThisYear: boolean;
}

export interface ProgressYear {
  streaks: StreakYearEntry[];
  longest: StreakYearEntry | null;
  startedThisYear: number;
}

const dayNumber = (date: string): number | null => {
  const stamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(stamp) ? null : Math.round(stamp / 86_400_000);
};

export function summarizeProgress(rows: readonly StreakYearRow[], year: number, today: string): ProgressYear {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const periodEnd = today < yearEnd ? today : yearEnd;
  const endDay = dayNumber(periodEnd);
  const startDay = dayNumber(yearStart);

  const streaks: StreakYearEntry[] = [];
  for (const row of rows) {
    const begin = dayNumber(row.start_date);
    if (begin === null || endDay === null || startDay === null) continue;
    // Seria rozpoczęta po końcu okresu jeszcze w tym roku nie istniała.
    if (begin > endDay) continue;
    const days = endDay - begin + 1;
    const countedFrom = Math.max(begin, startDay);
    streaks.push({
      name: row.name,
      icon: row.icon,
      startDate: row.start_date,
      days,
      daysInYear: endDay - countedFrom + 1,
      startedThisYear: row.start_date >= yearStart && row.start_date <= yearEnd,
    });
  }

  streaks.sort((a, b) => b.days - a.days || a.name.localeCompare(b.name, "pl"));
  return {
    streaks,
    longest: streaks[0] ?? null,
    startedThisYear: streaks.filter((s) => s.startedThisYear).length,
  };
}
