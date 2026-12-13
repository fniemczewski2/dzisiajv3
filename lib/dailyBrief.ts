// lib/dailyBrief.ts
//
// Briefing dnia – logika bez dostępu do bazy: kiedy pokazać kartę (od godziny z ustawień do zamknięcia przez
// użytkownika, tylko tego dnia) i które rachunki są dziś do zapłaty lub zaległe. Czas w strefie aplikacji.

import { billMonthStatus } from "@/lib/finance";
import { isAllDayEvent } from "@/lib/eventConflicts";
import { parseEventDate } from "@/lib/dateUtils";
import { format } from "date-fns";
import type { RecurringBill, Transaction } from "@/types/finance";
import type { Event } from "@/types/events";
import type { BriefEveningMode, Settings } from "@/types/settings";

const HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const DEFAULT_MORNING_TIME = "07:00";
const DEFAULT_EVENING_TIME = "21:00";

/** „HH:mm” w strefie Europe/Warsaw. */
export function appTimeHm(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

function normalizeHm(value: string | null | undefined, fallback: string): string {
  return value && HM_RE.test(value) ? value : fallback;
}

export interface BriefVisibility {
  morning: boolean;
  evening: boolean;
}

type BriefSettings = Pick<
  Settings,
  | "brief_morning_enabled"
  | "brief_evening_enabled"
  | "brief_morning_time"
  | "brief_evening_time"
  | "brief_dismissed_morning"
  | "brief_dismissed_evening"
>;

/** Brak wartości = włączone (zachowanie sprzed dodania włączników). */
const enabled = (value: boolean | undefined): boolean => value !== false;

/**
 * Karta widoczna, gdy jest włączona w ustawieniach, od ustawionej godziny do zamknięcia
 * (zamknięcie dotyczy tylko bieżącego dnia).
 */
export function briefVisibility(settings: BriefSettings, today: string, nowHm: string): BriefVisibility {
  const morningAt = normalizeHm(settings.brief_morning_time, DEFAULT_MORNING_TIME);
  const eveningAt = normalizeHm(settings.brief_evening_time, DEFAULT_EVENING_TIME);
  return {
    morning:
      enabled(settings.brief_morning_enabled) && nowHm >= morningAt && settings.brief_dismissed_morning !== today,
    evening:
      enabled(settings.brief_evening_enabled) && nowHm >= eveningAt && settings.brief_dismissed_evening !== today,
  };
}

export function eveningParts(mode: BriefEveningMode = "both"): { summary: boolean; tomorrow: boolean } {
  return { summary: mode !== "tomorrow", tomorrow: mode !== "summary" };
}

export interface BillsDue {
  dueToday: RecurringBill[];
  overdue: RecurringBill[];
}

/** Rachunki bieżącego miesiąca: termin dziś (niezapłacone) i po terminie bez płatności. */
export function billsDue(
  bills: readonly RecurringBill[],
  transactions: readonly Transaction[],
  today: string
): BillsDue {
  const monthKey = today.slice(0, 7);
  const dueToday: RecurringBill[] = [];
  const overdue: RecurringBill[] = [];
  for (const bill of bills) {
    if (!bill.active) continue;
    const { status, dueDates } = billMonthStatus(bill, monthKey, transactions, today);
    if (status === "overdue") overdue.push(bill);
    else if (status === "pending" && dueDates.includes(today)) dueToday.push(bill);
  }
  return { dueToday, overdue };
}

/**
 * Godzina wydarzenia w briefingu. Wydarzenie całodniowe jest zapisane jako 00:00–23:59, więc „00:00”
 * byłoby myląca informacją – zwracamy null, a widok pokazuje w tym miejscu oznaczenie „cały dzień”.
 */
export function eventTimeLabel(event: Pick<Event, "start_time" | "end_time">): string | null {
  if (isAllDayEvent(event)) return null;
  return format(parseEventDate(event.start_time), "HH:mm");
}

/** Pozycja listy kontrolnej wieczoru: moduł do uzupełnienia i to, czy jest już uzupełniony. */
export interface ChecklistItem {
  key: string;
  label: string;
  href: string;
  done: boolean;
}

/**
 * Pozycje wieczornej listy kontrolnej. Klucze trafiają do settings.brief_checklist_off (wyłączone
 * pozycje), więc raz nadanej wartości nie zmieniamy – zmiana rozsypałaby ustawienia użytkowników.
 */
export const BRIEF_CHECKLIST_ITEMS = [
  { key: "tasks", label: "Zadania na dziś" },
  { key: "meals", label: "Posiłki" },
  { key: "water", label: "Woda" },
  { key: "habits", label: "Nawyki" },
  { key: "mood", label: "Nastrój" },
  { key: "spending", label: "Wydatki" },
  { key: "bills", label: "Rachunki do zapłaty" },
  { key: "work", label: "Czas pracy" },
  { key: "people", label: "Kontakty" },
  { key: "letters", label: "Pisma z terminem" },
  { key: "mail", label: "Poczta" },
] as const;

export type BriefChecklistKey = (typeof BRIEF_CHECKLIST_ITEMS)[number]["key"];

/** Czy pozycja jest wymagana – użytkownik może wyłączyć każdą z nich w Ustawieniach. */
export function isChecklistItemOn(key: BriefChecklistKey, off: readonly string[] | null | undefined): boolean {
  return !off?.includes(key);
}

/** Kandydat na pozycję listy: wchodzi na listę tylko wtedy, gdy moduł jest włączony. */
export interface ChecklistCandidate extends ChecklistItem {
  enabled: boolean;
}

/** Lista kontrolna: tylko włączone moduły, nieuzupełnione na początku (kolejność w grupach zachowana). */
export function briefChecklist(candidates: readonly ChecklistCandidate[]): ChecklistItem[] {
  const open: ChecklistItem[] = [];
  const closed: ChecklistItem[] = [];
  for (const { enabled, ...item } of candidates) {
    if (!enabled) continue;
    (item.done ? closed : open).push(item);
  }
  return [...open, ...closed];
}

/** Postęp listy kontrolnej (pasek i podpis „3/7”). */
export function checklistProgress(items: readonly ChecklistItem[]): { done: number; total: number } {
  return { done: items.filter((i) => i.done).length, total: items.length };
}
