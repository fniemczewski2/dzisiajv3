// lib/taskRecurrence.ts
//
// Pola zadania cyklicznego. Nowa reguła trafia do `recurrence`; stare pola
// (repeat_days, recurring_until) wypełniamy zgodnie z nią, żeby starsze
// miejsca w kodzie i eksport danych nadal coś rozumiały.

import type { Task } from "@/types/tasks";
import { nextOccurrenceAfter, normalizeRule, withMonthDay, type RecurrenceRule } from "@/shared/recurrence";

/** Odpowiednik reguły w starym polu „co N dni” – tylko tam, gdzie da się go wyrazić. */
function legacyRepeatDays(rule: RecurrenceRule): number | null {
  if (rule.freq === "daily") return rule.interval;
  if (rule.freq === "weekly" && !rule.byWeekday?.length) return rule.interval * 7;
  return null;
}

/**
 * Pola zadania dla reguły. `dueDate` – termin zadania: z niego bierzemy dzień
 * miesiąca, żeby zadanie „31.” po krótszym miesiącu wracało na 31.
 */
export function taskRecurrenceFields(rule: RecurrenceRule | null, dueDate?: string | null): Partial<Task> {
  if (!rule)
    return { is_recurring: false, recurrence: null, repeat_days: null, recurring_until: null, recurrence_anchor: null };
  return {
    is_recurring: true,
    recurrence: withMonthDay(rule, dueDate),
    repeat_days: legacyRepeatDays(rule),
    recurring_until: rule.until ?? null,
    // Kotwica siatki reguły. Ustawiana przy włączeniu lub zmianie reguły; samo przeniesienie
    // terminu jej nie rusza, więc kolejne wystąpienia wypadają tam, gdzie dotąd.
    ...(dueDate ? { recurrence_anchor: dueDate } : {}),
  };
}

/** Dzień, od którego liczona jest siatka reguły: kotwica, a dla zadań sprzed jej wprowadzenia – termin. */
export function taskAnchor(task: Pick<Task, "recurrence_anchor" | "due_date">): string | null {
  return task.recurrence_anchor ?? task.due_date ?? null;
}

/** Reguła zadania: `recurrence`, a dla starszych zadań – co `repeat_days` dni. */
export function taskRule(
  task: Pick<Task, "is_recurring" | "recurrence" | "repeat_days" | "recurring_until">
): RecurrenceRule | null {
  if (!task.is_recurring) return null;
  const rule = normalizeRule(task.recurrence);
  if (rule) return rule;
  if (task.repeat_days && task.repeat_days > 0) {
    return { freq: "daily", interval: task.repeat_days, until: task.recurring_until ?? null };
  }
  return null;
}

/** Ile kolejnych terminów sprawdzamy, szukając pierwszego nieodwołanego. */
const MAX_SKIPPED_LOOKAHEAD = 60;

/**
 * Kolejny termin zadania cyklicznego po `after`, z pominięciem terminów odwołanych (skipped_dates).
 * Siatkę liczymy od kotwicy, więc odwołanie jednego terminu nie przestawia pozostałych.
 */
export function nextTaskOccurrence(
  task: Pick<
    Task,
    "due_date" | "recurrence" | "repeat_days" | "recurring_until" | "recurrence_anchor" | "skipped_dates"
  >,
  after: string
): string | null {
  const rule = taskRule(task);
  if (!rule) return null;
  const anchor = taskAnchor(task) ?? after;
  const skipped = new Set(task.skipped_dates ?? []);
  let from = after;
  for (let i = 0; i < MAX_SKIPPED_LOOKAHEAD; i++) {
    const next = nextOccurrenceAfter(anchor, rule, from);
    if (!next || !skipped.has(next)) return next;
    from = next;
  }
  return null;
}
