// lib/pendingDeletes.ts
//
// Usunięcia z oknem na „Cofnij”: wiersz znika z ekranu od razu, a z bazy dopiero po UNDO_WINDOW_MS.
// Rejestr jest wspólny dla całej karty, więc przejście na inną stronę nie gubi usunięcia, a dane pobrane
// w trakcie okna nie przywracają wiersza na ekran (withoutDeleted). Schowanie karty wykonuje usunięcia od razu.
// Każde usunięcie jest też zapisane w localStorage: gdy system zamknie aplikację przed końcem żądania albo
// zabraknie sieci, dokańcza je następne uruchomienie (replayStoredDeletes).

import { PENDING_DELETE_REPLAY_MS, UNDO_WINDOW_MS } from "@/config/timing";
import { DELETE_DEFERRED_EVENT, USER_LOCAL_STORAGE_KEYS } from "@/config/storage";
import { isNetworkError } from "@/lib/networkError";
import type { DeleteJob } from "@/lib/deleteJobs";

export interface StoredDelete {
  key: string;
  userId: string;
  job: DeleteJob;
  /** Chwila usunięcia (ms). */
  at: number;
}

interface PendingDelete {
  timer: ReturnType<typeof setTimeout>;
  commit: () => Promise<void>;
}

const pending = new Map<string, PendingDelete>();
/** Usunięcia wysłane, bez odpowiedzi. */
const running = new Set<string>();
/** Ukryte na ekranie: oczekujące, w trakcie zapisu i usunięte w tej sesji. */
const hidden = new Set<string>();
/** Ukryte na podstawie zapisu z poprzedniego uruchomienia lub innej karty. */
const adopted = new Set<string>();
let listening = false;
let storageRead = false;

function readStored(): StoredDelete[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(USER_LOCAL_STORAGE_KEYS.pendingDeletes) ?? "[]");
    return Array.isArray(value) ? (value as StoredDelete[]).filter((entry) => entry?.key && entry.job) : [];
  } catch {
    // Brak localStorage (tryb prywatny, serwer) albo uszkodzony zapis: zostaje samo okno w tej karcie.
    return [];
  }
}

function updateStored(change: (entries: StoredDelete[]) => StoredDelete[]): void {
  try {
    const next = change(readStored());
    if (next.length > 0) localStorage.setItem(USER_LOCAL_STORAGE_KEYS.pendingDeletes, JSON.stringify(next));
    else localStorage.removeItem(USER_LOCAL_STORAGE_KEYS.pendingDeletes);
  } catch {
    // Jak wyżej.
  }
}

const forget = (key: string) => updateStored((entries) => entries.filter((entry) => entry.key !== key));

/** Ukrywa wiersze, których usunięcia nie dokończyło poprzednie uruchomienie – zanim pokażą się dane z IndexedDB. */
function adoptStored(): void {
  if (storageRead || typeof window === "undefined") return;
  storageRead = true;
  for (const { key } of readStored()) {
    adopted.add(key);
    hidden.add(key);
  }
}

async function run(key: string): Promise<void> {
  const entry = pending.get(key);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(key);
  running.add(key);
  let deferred = false;
  try {
    await entry.commit();
    forget(key);
  } catch (error) {
    // Bez sieci usunięcie czeka w zapisie, a wiersz zostaje ukryty. Każdy inny błąd zgłasza `commit`;
    // wiersz jest nadal w bazie, więc go odsłaniamy.
    deferred = isNetworkError(error);
    if (!deferred) {
      hidden.delete(key);
      forget(key);
    }
  } finally {
    running.delete(key);
  }
  if (deferred) globalThis.dispatchEvent?.(new CustomEvent(DELETE_DEFERRED_EVENT));
}

/** Wykonuje wszystkie oczekujące usunięcia bez czekania (schowanie lub zamknięcie karty). */
export function flushPendingDeletes(): Promise<void[]> {
  return Promise.all([...pending.keys()].map(run));
}

function listen() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushPendingDeletes();
  });
  globalThis.addEventListener("pagehide", () => void flushPendingDeletes());
}

/** Odkłada usunięcie. `commit` odrzucony wyjątkiem = wiersz został w bazie. */
export function schedulePendingDelete({ key, userId, job }: Omit<StoredDelete, "at">, commit: () => Promise<void>) {
  listen();
  const previous = pending.get(key);
  if (previous) clearTimeout(previous.timer);
  hidden.add(key);
  updateStored((entries) => [...entries.filter((entry) => entry.key !== key), { key, userId, job, at: Date.now() }]);
  pending.set(key, { commit, timer: setTimeout(() => void run(key), UNDO_WINDOW_MS) });
}

/** Cofnięcie. false – usunięcie jest już wysłane. */
export function cancelPendingDelete(key: string): boolean {
  const entry = pending.get(key);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pending.delete(key);
  hidden.delete(key);
  forget(key);
  return true;
}

export interface ReplayResult {
  /** Dokończone usunięcia. */
  done: StoredDelete[];
  /** Usunięcia odrzucone przez bazę lub serwer – wpisy wracają na listy. */
  failed: StoredDelete[];
  /** Za ile ms sprawdzić ponownie (zapis innej karty może być jeszcze w oknie „Cofnij”); null – nie trzeba. */
  retryIn: number | null;
}

/**
 * Dokańcza usunięcia zapisane przez poprzednie uruchomienie lub inną kartę. `execute` odrzucone błędem sieci
 * zostawia zapis na następną próbę.
 */
export async function replayStoredDeletes(
  userId: string,
  execute: (job: DeleteJob) => Promise<void>
): Promise<ReplayResult> {
  adoptStored();
  const result: ReplayResult = { done: [], failed: [], retryIn: null };
  const stored = readStored();
  const keys = new Set(stored.map((entry) => entry.key));
  // Zapis zniknął: inna karta usunięcie wykonała albo cofnęła – rozstrzygają dane z bazy.
  for (const key of adopted) {
    if (keys.has(key)) continue;
    adopted.delete(key);
    hidden.delete(key);
  }
  for (const entry of stored) {
    if (entry.userId !== userId || pending.has(entry.key) || running.has(entry.key)) continue;
    const wait = entry.at + PENDING_DELETE_REPLAY_MS - Date.now();
    if (wait > 0) {
      result.retryIn = Math.min(result.retryIn ?? wait, wait);
      continue;
    }
    running.add(entry.key);
    try {
      await execute(entry.job);
      forget(entry.key);
      adopted.delete(entry.key);
      result.done.push(entry);
    } catch (error) {
      if (isNetworkError(error)) break;
      forget(entry.key);
      adopted.delete(entry.key);
      hidden.delete(entry.key);
      result.failed.push(entry);
    } finally {
      running.delete(entry.key);
    }
  }
  return result;
}

/** Wylogowanie / zmiana konta: rejestr poprzedniej osoby znika, a nic już nie jest wysyłane. */
export function clearPendingDeletes(): void {
  pending.forEach((entry) => clearTimeout(entry.timer));
  pending.clear();
  hidden.clear();
  adopted.clear();
  updateStored(() => []);
}

/** Klucz zadania: id liczbowe mogłoby się powtórzyć w innej tabeli. */
export const taskDeleteKey = (id: unknown): string => `task:${String(id)}`;

/** Pomija wiersze usunięte lub czekające na usunięcie. Klucz: domyślnie `id` (uuid). */
export function withoutDeleted<T>(rows: T[], keyOf: (row: T) => unknown = (row) => (row as { id?: unknown })?.id): T[] {
  adoptStored();
  if (hidden.size === 0) return rows;
  return rows.filter((row) => {
    const key = keyOf(row);
    return typeof key !== "string" || !hidden.has(key);
  });
}

/** Dane zapytania z IndexedDB (lista albo obiekt z listami) bez wierszy czekających na usunięcie. */
export function pruneDeleted(queryKey: readonly unknown[], data: unknown): unknown {
  adoptStored();
  if (hidden.size === 0) return data;
  const isTasks = String(queryKey[0]).includes("task");
  const prune = (rows: unknown[]) =>
    withoutDeleted(rows, (row) => {
      const id = (row as { id?: unknown } | null)?.id;
      return isTasks && id !== undefined ? taskDeleteKey(id) : id;
    });
  if (Array.isArray(data)) return prune(data);
  if (typeof data !== "object" || data === null) return data;
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? prune(value) : value])
  );
}
