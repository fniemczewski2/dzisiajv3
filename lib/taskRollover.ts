// lib/taskRollover.ts
//
// Przesuwanie niewykonanych zadań z minionych dni na dzień dzisiejszy.
// Bez Reacta – logika do przetestowania osobno (components/TaskRollover.tsx
// wykonuje na jej podstawie zapytania do bazy).

/** Zadanie do przesunięcia: tylko to, co potrzebne do zapisu i do cofnięcia. */
export interface RolloverRow {
  id: string;
  due_date: string;
}

/**
 * Czy przebieg na dziś już się odbył. Wartość w localStorage ma postać
 * `<userId>:<yyyy-MM-dd>` – zmiana konta albo doby wymusza kolejny przebieg.
 */
export function rolloverStamp(userId: string, today: string): string {
  return `${userId}:${today}`;
}

/**
 * Terminy sprzed przesunięcia, pogrupowane do cofnięcia: jeden UPDATE na datę
 * zamiast jednego na zadanie.
 */
export function groupByDueDate(rows: readonly RolloverRow[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.due_date) continue;
    const ids = groups.get(row.due_date);
    if (ids) ids.push(String(row.id));
    else groups.set(row.due_date, [String(row.id)]);
  }
  return groups;
}

/** Komunikat w toaście – polska odmiana liczby zadań. */
export function rolloverMessage(count: number): string {
  if (count === 1) return "Przeniesiono 1 zaległe zadanie na dziś.";
  const rest = count % 100;
  const unit = count % 10;
  const few = unit >= 2 && unit <= 4 && !(rest >= 12 && rest <= 14);
  return `Przeniesiono ${count} ${few ? "zaległe zadania" : "zaległych zadań"} na dziś.`;
}
