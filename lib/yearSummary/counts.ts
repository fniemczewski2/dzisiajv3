// lib/yearSummary/counts.ts
//
// Moduły, dla których podsumowanie roku pokazuje samą liczbę wpisów – bez osobnej sekcji z wykresami.
// Dzięki temu „Dane” obejmują całą aplikację, a nie tylko moduły z własną sekcją. Liczby pobiera
// hooks/db/useYearCounts.ts jednym zapytaniem zliczającym na moduł (head: true, bez przesyłania wierszy).
//
// Moduły bez trwałych danych (Pakowanie, Trening, Pogoda, Wiadomości, Pomodoro) nie mają tu czego liczyć.

export interface YearCountSource {
  key: string;
  label: string;
  href: string;
  /** Ścieżka modułu w Ustawieniach – sekcja pomija moduły wyłączone. */
  module: string;
  table: string;
  /** Kolumna z datą powstania wpisu. */
  dateColumn: string;
  /** Kolumna typu timestamp wymaga porównania z pełną datą i godziną. */
  timestamp: boolean;
  /** Dopisek, gdy liczba nie oznacza dokładnie „utworzone w tym roku”. */
  note?: string;
}

export const YEAR_COUNT_SOURCES: readonly YearCountSource[] = [
  {
    key: "notes",
    label: "Notatki",
    href: "/notes",
    module: "/notes",
    table: "notes",
    // Tabela notatek nie ma daty utworzenia – liczymy po ostatniej zmianie.
    dateColumn: "updated_at",
    timestamp: true,
    note: "według daty ostatniej zmiany",
  },
  {
    key: "recipes",
    label: "Przepisy",
    href: "/notes/recipes",
    module: "/notes/recipes",
    table: "recipes",
    dateColumn: "created_at",
    timestamp: true,
  },
  {
    key: "shopping",
    label: "Listy zakupów",
    href: "/notes/shopping",
    module: "/notes/shopping",
    table: "shopping_lists",
    dateColumn: "inserted_at",
    timestamp: true,
  },
  {
    key: "people",
    label: "Nowe kontakty",
    href: "/people",
    module: "/people",
    table: "people",
    dateColumn: "created_at",
    timestamp: true,
  },
  {
    key: "reports",
    label: "Protokoły",
    href: "/notes/reports",
    module: "/notes/reports",
    table: "reports",
    dateColumn: "date",
    timestamp: false,
  },
  {
    key: "polls",
    label: "Terminy (ankiety)",
    href: "/meetings",
    module: "/meetings",
    table: "meeting_polls",
    dateColumn: "created_at",
    timestamp: true,
  },
  {
    key: "vcards",
    label: "Wizytówki",
    href: "/profiles",
    module: "/profiles",
    table: "vcard_profiles",
    dateColumn: "created_at",
    timestamp: true,
  },
  {
    key: "daySchemas",
    label: "Schematy dnia",
    href: "/tasks/daySchema",
    module: "/tasks/daySchema",
    table: "day_schemas",
    dateColumn: "created_at",
    timestamp: true,
  },
];

/** Zakres roku do zapytania: dla kolumn z godziną potrzebny jest pełny znacznik czasu. */
export function yearBounds(year: number, timestamp: boolean): { from: string; to: string } {
  return timestamp
    ? { from: `${year}-01-01T00:00:00`, to: `${year}-12-31T23:59:59` }
    : { from: `${year}-01-01`, to: `${year}-12-31` };
}
