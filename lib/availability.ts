// lib/availability.ts
//
// Kalendarze niedostępności: z wydarzeń trwających co najmniej dobę wyliczamy zakresy dni,
// na które trzeba wysłać wpis „Nieobecność”, i porównujemy je z wpisami już wysłanymi.
// Czysta logika – zapytania i wywołania API są w lib/server/availabilitySync.ts.

import { parseEventDate } from "@/lib/dateUtils";

/** Wydarzenie krótsze niż doba nie oznacza nieobecności – to zwykły termin w ciągu dnia. */
const MIN_BUSY_HOURS = 24;

/** Tytuł wpisu wysyłanego do kalendarza niedostępności. */
export const ABSENCE_TITLE = "Nieobecność";

export interface BusyEvent {
  start_time: string;
  end_time: string;
  /** „free” = wydarzenie oznaczone jako „dostępny”; pomijamy je. */
  show_as?: string | null;
}

/** Zakres dni włącznie: od `start_date` do `end_date` (obie daty „yyyy-MM-dd”). */
export interface DayRange {
  start_date: string;
  end_date: string;
}

export interface ExistingBlock extends DayRange {
  id: string;
  remote_event_id: string;
}

export interface BlockPlan {
  create: DayRange[];
  /** Wpis istnieje, ale zmienił się jego koniec – wystarczy zmienić go u dostawcy. */
  update: (ExistingBlock & { end_date: string })[];
  remove: ExistingBlock[];
}

const DAY_MS = 86_400_000;

function toDay(value: string): string {
  const date = parseEventDate(value);
  return Number.isNaN(date.getTime()) ? "" : dayString(date);
}

function dayString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Dzień o `offset` dni dalej; liczony w południe, żeby zmiana czasu nie przesunęła daty. */
export function shiftDay(day: string, offset: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayString(new Date(y, m - 1, d + offset, 12));
}

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/**
 * Zakresy dni nieobecności z listy wydarzeń. Bierzemy wydarzenia trwające co najmniej `MIN_BUSY_HOURS`
 * i nieoznaczone jako „dostępny”, a zakresy stykające się lub zachodzące na siebie scalamy w jeden –
 * wtedy w cudzym kalendarzu jest jeden wpis na cały wyjazd, a nie wpis na każdy dzień.
 */
/** Zakres dni jednego wydarzenia albo null, gdy nie oznacza nieobecności. */
function absenceRangeOf(event: BusyEvent, minHours: number): DayRange | null {
  if (event.show_as === "free") return null;
  const start = parseEventDate(event.start_time).getTime();
  const end = parseEventDate(event.end_time).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  if (end - start < minHours * 3_600_000) return null;

  const startDay = toDay(event.start_time);
  const endDay = toDay(event.end_time);
  return startDay && endDay ? { start_date: startDay, end_date: endDay } : null;
}

/** Scalanie posortowanych zakresów: zachodzące i stykające się dają jeden wpis. */
function mergeRanges(sorted: readonly DayRange[]): DayRange[] {
  const merged: DayRange[] = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    // Stykające się zakresy (koniec jednego = dzień przed początkiem drugiego) też scalamy.
    if (last && daysBetween(last.end_date, range.start_date) <= 1) {
      if (range.end_date > last.end_date) last.end_date = range.end_date;
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

export function absenceRanges(events: readonly BusyEvent[], minHours: number = MIN_BUSY_HOURS): DayRange[] {
  const ranges = events
    .map((event) => absenceRangeOf(event, minHours))
    .filter((range): range is DayRange => range !== null)
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date));

  return mergeRanges(ranges);
}

/**
 * Co zrobić w jednym kalendarzu niedostępności: które wpisy dodać, którym zmienić koniec,
 * a które usunąć. Kluczem jest dzień początkowy – zakres zwykle rośnie albo się skraca,
 * a przesunięty początek to z punktu widzenia odbiorcy inna nieobecność.
 */
export function planBlocks(desired: readonly DayRange[], existing: readonly ExistingBlock[]): BlockPlan {
  const byStart = new Map(existing.map((block) => [block.start_date, block]));
  const plan: BlockPlan = { create: [], update: [], remove: [] };

  for (const range of desired) {
    const current = byStart.get(range.start_date);
    if (!current) {
      plan.create.push(range);
      continue;
    }
    byStart.delete(range.start_date);
    if (current.end_date !== range.end_date) plan.update.push({ ...current, end_date: range.end_date });
  }

  plan.remove.push(...byStart.values());
  return plan;
}

/** Koniec wydarzenia całodniowego u dostawców jest rozłączny: 12–14 zapisujemy jako 12 … 15. */
export function exclusiveEnd(range: DayRange): string {
  return shiftDay(range.end_date, 1);
}
