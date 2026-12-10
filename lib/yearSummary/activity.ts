// lib/yearSummary/activity.ts
//
// Podsumowanie roku dla modułów opartych na dziennych wpisach: zadania, nawyki, czas pracy i posiłki.
// Czyste funkcje – dane pobiera components/year/ActivityYearSection.tsx.
//
// Wspólna miara dla wszystkich czterech: ile dni w roku ma wpis i jak to wygląda w kolejnych miesiącach.
// Liczba wpisów bez liczby dni wprowadzałaby w błąd (dziesięć posiłków jednego dnia to nie dziesięć dni
// prowadzonego dziennika).

/** Wiersz z datą dnia – wspólny mianownik zadań, nawyków, czasu pracy i posiłków. */
export interface DatedRow {
  date: string;
}

export interface MonthlyCount {
  /** 0 = styczeń. */
  month: number;
  count: number;
  /** Ten sam miesiąc rok wcześniej; null – brak danych za tamten rok. */
  previous: number | null;
}

function monthIndex(date: string): number {
  return Number(date.slice(5, 7)) - 1;
}

/** Liczba wpisów w kolejnych miesiącach. */
export function countByMonth(rows: readonly DatedRow[]): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  for (const row of rows) {
    const month = monthIndex(row.date);
    if (month >= 0 && month < 12) months[month] += 1;
  }
  return months;
}

/** Liczba różnych dni z wpisem. */
export function activeDays(rows: readonly DatedRow[]): number {
  return new Set(rows.map((r) => r.date)).size;
}

/** Najdłuższy ciąg następujących po sobie dni z wpisem. */
export function longestStreak(rows: readonly DatedRow[]): number {
  const days = [...new Set(rows.map((r) => r.date))].sort((a, b) => a.localeCompare(b));
  let best = 0;
  let current = 0;
  let previous: number | null = null;
  for (const day of days) {
    const stamp = Date.parse(`${day}T00:00:00Z`);
    if (Number.isNaN(stamp)) continue;
    const dayNumber = Math.round(stamp / 86_400_000);
    current = previous !== null && dayNumber === previous + 1 ? current + 1 : 1;
    previous = dayNumber;
    if (current > best) best = current;
  }
  return best;
}

export interface TasksYear {
  created: number;
  done: number;
  /** Udział wykonanych w założonych (0–100); null, gdy nic nie założono. */
  completion: number | null;
  byCategory: Array<{ name: string; count: number }>;
  byMonth: number[];
}

export interface TaskRow extends DatedRow {
  status: string;
  category: string | null;
}

export function summarizeTasks(rows: readonly TaskRow[]): TasksYear {
  const done = rows.filter((t) => t.status === "done").length;
  const counts = new Map<string, number>();
  for (const row of rows) {
    const name = row.category?.trim() || "Bez kategorii";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return {
    created: rows.length,
    done,
    completion: rows.length === 0 ? null : (done / rows.length) * 100,
    byCategory: [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl")),
    byMonth: countByMonth(rows),
  };
}

export interface HabitRow extends DatedRow {
  habits_done: string[] | null;
  water_amount: number | null;
}

export interface HabitsYear {
  /** Dni, w których odhaczono choć jeden nawyk. */
  days: number;
  /** Wszystkie odhaczenia razem. */
  checks: number;
  longestStreak: number;
  /** Identyfikatory nawyków – kolumna habits_done trzyma id, nie nazwy; etykietę dokłada widok. */
  byHabit: Array<{ id: string; count: number }>;
  /** Suma wypitej wody w litrach. */
  water: number;
  byMonth: number[];
}

export function summarizeHabits(rows: readonly HabitRow[]): HabitsYear {
  const counts = new Map<string, number>();
  let checks = 0;
  let water = 0;
  const withHabits: DatedRow[] = [];
  for (const row of rows) {
    water += row.water_amount ?? 0;
    const done = row.habits_done ?? [];
    if (done.length === 0) continue;
    withHabits.push({ date: row.date });
    checks += done.length;
    for (const habit of done) {
      // habits_done bywa tablicą z pustym wpisem – taki wpis nie wskazuje nawyku, więc nie tworzy
      // pozycji na liście, ale nadal liczy się do odhaczeń tego dnia.
      const id = typeof habit === "string" ? habit.trim() : "";
      if (!id) continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return {
    days: activeDays(withHabits),
    checks,
    longestStreak: longestStreak(withHabits),
    byHabit: [...counts.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id, "pl")),
    water,
    byMonth: countByMonth(withHabits),
  };
}

export interface WorkRow {
  start_time: string;
  end_time: string | null;
}

export interface WorkYear {
  /** Suma przepracowanych godzin (wpisy bez końca są pomijane). */
  hours: number;
  days: number;
  /** Godziny w kolejnych miesiącach. */
  hoursByMonth: number[];
  /** Najdłuższy dzień pracy w godzinach. */
  longestDay: number;
}

export function summarizeWork(rows: readonly WorkRow[]): WorkYear {
  const byDay = new Map<string, number>();
  const hoursByMonth = Array.from({ length: 12 }, () => 0);
  for (const row of rows) {
    if (!row.end_time) continue;
    const start = Date.parse(row.start_time);
    const end = Date.parse(row.end_time);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;
    const hours = (end - start) / 3_600_000;
    const day = row.start_time.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + hours);
    const month = monthIndex(day);
    if (month >= 0 && month < 12) hoursByMonth[month] += hours;
  }
  const perDay = [...byDay.values()];
  return {
    hours: perDay.reduce((a, b) => a + b, 0),
    days: byDay.size,
    hoursByMonth,
    longestDay: perDay.length === 0 ? 0 : Math.max(...perDay),
  };
}

export interface MealRow extends DatedRow {
  slot: string;
  name: string;
}

export interface MealsYear {
  meals: number;
  days: number;
  bySlot: Array<{ name: string; count: number }>;
  topDishes: Array<{ name: string; count: number }>;
  byMonth: number[];
}

export function summarizeMeals(rows: readonly MealRow[], topLimit = 5): MealsYear {
  const slots = new Map<string, number>();
  const dishes = new Map<string, number>();
  for (const row of rows) {
    // Posiłek bez pory albo bez nazwy (wpis z integracji) liczy się do sumy, ale nie tworzy pozycji listy.
    const slot = typeof row.slot === "string" ? row.slot : "";
    if (slot) slots.set(slot, (slots.get(slot) ?? 0) + 1);
    const dish = typeof row.name === "string" ? row.name.trim().replaceAll(/\s+/g, " ") : "";
    if (dish) dishes.set(dish, (dishes.get(dish) ?? 0) + 1);
  }
  const sorted = (map: Map<string, number>) =>
    [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl"));
  return {
    meals: rows.length,
    days: activeDays(rows),
    bySlot: sorted(slots),
    topDishes: sorted(dishes).slice(0, topLimit),
    byMonth: countByMonth(rows),
  };
}
