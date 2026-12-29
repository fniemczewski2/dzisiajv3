// lib/yearSummary/heatmap.ts
//
// Mapa aktywności roku: liczba wpisów na dzień (wykonane zadania wg terminu, odhaczone nawyki,
// dzień z czasem pracy) i poziom natężenia 0–4 względem najaktywniejszego dnia.

import type { HabitRow, TaskRow, WorkRow } from "./activity";

export interface HeatDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface Heatmap {
  days: HeatDay[];
  /** Puste pola przed 1 stycznia, żeby wiersze były dniami tygodnia od poniedziałku. */
  offset: number;
  activeDays: number;
}

export function buildHeatmap(
  year: number,
  tasks: readonly TaskRow[],
  habits: readonly HabitRow[],
  work: readonly WorkRow[]
): Heatmap {
  const counts = new Map<string, number>();
  const add = (date: string, n: number) => {
    if (n > 0) counts.set(date, (counts.get(date) ?? 0) + n);
  };
  for (const t of tasks) if (t.status === "done") add(t.date, 1);
  for (const h of habits) add(h.date, h.habits_done?.length ?? 0);
  for (const day of new Set(work.map((w) => w.start_time.slice(0, 10)))) add(day, 1);

  const inYear = [...counts.entries()].filter(([date]) => date.startsWith(`${year}-`));
  const max = Math.max(1, ...inYear.map(([, n]) => n));
  const days: HeatDay[] = [];
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toISOString().slice(0, 10);
    const count = counts.get(date) ?? 0;
    days.push({ date, count, level: Math.ceil((count / max) * 4) as HeatDay["level"] });
  }
  return { days, offset: (new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7, activeDays: inYear.length };
}
