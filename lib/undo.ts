// lib/undo.ts
//
// Wspólne elementy „Cofnij”: opcje toastu z akcją, wartości sprzed edycji i powrót usuniętego wiersza na miejsce.

import { UNDO_WINDOW_MS } from "@/config/timing";
import type { NotificationOptions } from "@/types/toasts";

export const UNDONE_EDIT = "Cofnięto zmianę";

export function undoOptions(onUndo: () => unknown): NotificationOptions {
  return { durationMs: UNDO_WINDOW_MS, action: { label: "Cofnij", onClick: () => void onUndo() } };
}

/** Poprzednie wartości zmienianych pól. Pole, którego nie było, wraca jako null (undefined nie trafia do bazy). */
export function previousValues<T extends object>(before: T, updates: Partial<T>): Partial<T> {
  const entries = Object.entries(updates)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => [key, (before as Record<string, unknown>)[key] ?? null]);
  return Object.fromEntries(entries) as Partial<T>;
}

/** Wstawia wiersz z powrotem na jego miejsce; gdy już jest na liście – bez zmian. */
export function restoreAt<T>(list: T[], index: number, item: T, same: (row: T) => boolean): T[] {
  if (list.some(same)) return list;
  const next = [...list];
  next.splice(index < 0 ? next.length : Math.min(index, next.length), 0, item);
  return next;
}
