// lib/yearSummary/letters.ts
//
// Podsumowanie roku dla modułu Pisma: ile spraw i pism, w jakich kategoriach, jak organy dotrzymywały
// terminów i jak długo czekałeś na odpowiedź. Czyste funkcje – dane pobiera hooks/db/useYearExtras.ts.
//
// Terminowość liczymy wyłącznie dla pism z wyznaczonym terminem (response_date). Pismo bez terminu
// (np. kategoria „Inne”) nie jest ani terminowe, ani spóźnione – wliczenie go zafałszowałoby odsetek.

export interface LetterYearRow {
  issue_date: string;
  sent_date: string | null;
  response_date: string | null;
  response_received_date: string | null;
  category: string;
  category_other: string | null;
  case_id: string | null;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface LettersYear {
  letters: number;
  cases: number;
  byMonth: number[];
  byCategory: NamedCount[];
  /** Pisma z terminem odpowiedzi – mianownik terminowości. */
  withTerm: number;
  onTime: number;
  late: number;
  /** Bez odpowiedzi, termin jeszcze nie minął. */
  awaiting: number;
  /** Bez odpowiedzi, termin minął – bezczynność organu. */
  overdue: number;
  /** Mediana dni od złożenia do otrzymania odpowiedzi; null – brak odpowiedzi w tym roku. */
  medianResponseDays: number | null;
}

const monthIndex = (date: string): number => Number(date.slice(5, 7)) - 1;

const dayNumber = (date: string): number | null => {
  const stamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(stamp) ? null : Math.round(stamp / 86_400_000);
};

/** Dni między złożeniem a odpowiedzią; null, gdy którejś daty brakuje. */
function responseDays(row: LetterYearRow): number | null {
  if (!row.response_received_date) return null;
  const start = dayNumber(row.sent_date ?? row.issue_date);
  const end = dayNumber(row.response_received_date);
  if (start === null || end === null || end < start) return null;
  return end - start;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

const categoryName = (row: LetterYearRow): string =>
  row.category === "Inne" ? row.category_other?.trim() || "Inne" : row.category;

/** Jak wypadł termin odpowiedzi dla jednego pisma. „none” – pismo bez wyznaczonego terminu. */
type TermStatus = "none" | "onTime" | "late" | "awaiting" | "overdue";

function termStatus(row: LetterYearRow, today: string): TermStatus {
  if (!row.response_date) return "none";
  if (row.response_received_date) return row.response_received_date <= row.response_date ? "onTime" : "late";
  return row.response_date < today ? "overdue" : "awaiting";
}

export function summarizeLetters(rows: readonly LetterYearRow[], today: string): LettersYear {
  const byMonth = Array.from({ length: 12 }, () => 0);
  const categories = new Map<string, number>();
  const cases = new Set<string>();
  const durations: number[] = [];
  const terms: Record<TermStatus, number> = { none: 0, onTime: 0, late: 0, awaiting: 0, overdue: 0 };

  for (const row of rows) {
    const month = monthIndex(row.issue_date);
    if (month >= 0 && month < 12) byMonth[month] += 1;
    const name = categoryName(row);
    categories.set(name, (categories.get(name) ?? 0) + 1);
    cases.add(row.case_id ?? `letter:${row.issue_date}:${name}:${row.response_date ?? ""}`);

    const days = responseDays(row);
    if (days !== null) durations.push(days);

    terms[termStatus(row, today)] += 1;
  }

  return {
    letters: rows.length,
    cases: cases.size,
    byMonth,
    byCategory: [...categories.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl")),
    withTerm: rows.length - terms.none,
    onTime: terms.onTime,
    late: terms.late,
    awaiting: terms.awaiting,
    overdue: terms.overdue,
    medianResponseDays: median(durations),
  };
}
