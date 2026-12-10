// lib/yearSummary/health.ts
//
// Podsumowanie roku dla Zdrowia i nastroju: kroki, sen i wpisy nastroju. Czyste funkcje – dane pobiera
// hooks/db/useYearExtras.ts, i tylko wtedy, gdy użytkownik wyraził odpowiednią zgodę.
//
// Średnie liczymy po dniach z pomiarem, nie po wszystkich dniach roku: dzień bez zegarka to brak danych,
// a nie zero kroków, więc dzielenie przez 365 zaniżałoby wynik.

export interface HealthDayRow {
  date: string;
  steps: number | null;
  sleep_minutes: number | null;
}

export interface HealthYear {
  daysWithSteps: number;
  totalSteps: number;
  avgSteps: number | null;
  bestStepsDay: { date: string; steps: number } | null;
  /** Średnia dzienna liczba kroków w kolejnych miesiącach (0 – brak pomiarów). */
  stepsByMonth: number[];
  daysWithSleep: number;
  avgSleepMinutes: number | null;
  /** Średnia długość snu w kolejnych miesiącach, w minutach (0 – brak pomiarów). */
  sleepByMonth: number[];
}

const monthIndex = (date: string): number => Number(date.slice(5, 7)) - 1;

/** Średnie miesięczne z sum i liczby dni z pomiarem. */
function monthlyAverages(sums: readonly number[], counts: readonly number[]): number[] {
  return sums.map((sum, i) => (counts[i] > 0 ? Math.round(sum / counts[i]) : 0));
}

export function summarizeHealth(rows: readonly HealthDayRow[]): HealthYear {
  const stepSums = Array.from({ length: 12 }, () => 0);
  const stepDays = Array.from({ length: 12 }, () => 0);
  const sleepSums = Array.from({ length: 12 }, () => 0);
  const sleepDays = Array.from({ length: 12 }, () => 0);
  let totalSteps = 0;
  let daysWithSteps = 0;
  let totalSleep = 0;
  let daysWithSleep = 0;
  let bestStepsDay: { date: string; steps: number } | null = null;

  for (const row of rows) {
    const month = monthIndex(row.date);
    if (month < 0 || month > 11) continue;
    if (typeof row.steps === "number" && row.steps > 0) {
      totalSteps += row.steps;
      daysWithSteps += 1;
      stepSums[month] += row.steps;
      stepDays[month] += 1;
      if (!bestStepsDay || row.steps > bestStepsDay.steps) bestStepsDay = { date: row.date, steps: row.steps };
    }
    if (typeof row.sleep_minutes === "number" && row.sleep_minutes > 0) {
      totalSleep += row.sleep_minutes;
      daysWithSleep += 1;
      sleepSums[month] += row.sleep_minutes;
      sleepDays[month] += 1;
    }
  }

  return {
    daysWithSteps,
    totalSteps,
    avgSteps: daysWithSteps > 0 ? Math.round(totalSteps / daysWithSteps) : null,
    bestStepsDay,
    stepsByMonth: monthlyAverages(stepSums, stepDays),
    daysWithSleep,
    avgSleepMinutes: daysWithSleep > 0 ? Math.round(totalSleep / daysWithSleep) : null,
    sleepByMonth: monthlyAverages(sleepSums, sleepDays),
  };
}

export interface MoodYearRow {
  date: string;
  mood_id: string;
}

export interface MoodsYear {
  days: number;
  byMonth: number[];
  byMood: { name: string; count: number }[];
}

/** Nastroje po etykietach z ustawień; nieznane identyfikatory trafiają do „Inny”. */
export function summarizeMoods(
  rows: readonly MoodYearRow[],
  options: readonly { id: string; label: string }[]
): MoodsYear {
  const labels = new Map(options.map((o) => [o.id, o.label]));
  const byMonth = Array.from({ length: 12 }, () => 0);
  const counts = new Map<string, number>();
  const days = new Set<string>();

  for (const row of rows) {
    const month = monthIndex(row.date);
    if (month >= 0 && month < 12) byMonth[month] += 1;
    days.add(row.date);
    const name = labels.get(row.mood_id) ?? "Inny";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return {
    days: days.size,
    byMonth,
    byMood: [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl")),
  };
}
