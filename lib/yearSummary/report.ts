// lib/yearSummary/report.ts
//
// Podsumowanie roku jako Markdown do zapisania w Obsidianie: nagłówek YAML, sekcje z liczbami i tabele.
// Czysta funkcja – dane zbiera components/year/YearExportButton.tsx.

export interface ReportStat {
  label: string;
  value: string;
}

/** Komórka tabeli; null i undefined dopuszczone, bo wiersz z bazy bywa niepełny. */
export type ReportCell = string | number | null | undefined;

export interface ReportTable {
  title: string;
  /** Nagłówki kolumn; pierwsza kolumna to nazwa pozycji. */
  headers: readonly string[];
  rows: readonly (readonly ReportCell[])[];
}

export interface ReportSection {
  title: string;
  stats: readonly ReportStat[];
  tables?: readonly ReportTable[];
  /** Zastrzeżenie do liczb w tej sekcji (np. sposób liczenia). */
  note?: string;
}

/** Nazwa pliku bez znaków, które psują synchronizację między systemami plików. */
export function yearReportFileName(year: number): string {
  return `podsumowanie-${year}.md`;
}

/**
 * Komórka tabeli: pionowa kreska rozbiłaby wiersz, a brakująca wartość – cały plik. Dane pochodzą
 * z bazy, więc pole puste albo nieoczekiwanego typu jest możliwe i nie może przerywać eksportu.
 */
const escapeCell = (value: ReportCell): string =>
  value === null || value === undefined ? "" : String(value).replaceAll("|", String.raw`\|`);

/** Wiersz dopasowany do liczby kolumn: nadmiarowe komórki obcinamy, brakujące uzupełniamy pustymi. */
function renderRow(row: readonly ReportCell[], columns: number): string {
  const cells = Array.from({ length: columns }, (_, i) => escapeCell(row[i]));
  return `| ${cells.join(" | ")} |`;
}

function renderTable(table: ReportTable): string[] {
  if (table.rows.length === 0) return [];
  const columns = table.headers.length;
  return [
    `### ${table.title}`,
    "",
    renderRow(table.headers, columns),
    `| ${table.headers.map(() => "---").join(" | ")} |`,
    ...table.rows.map((row) => renderRow(row, columns)),
    "",
  ];
}

export function buildYearReport(year: number, sections: readonly ReportSection[], generatedOn: string): string {
  const lines: string[] = [
    "---",
    `tytul: Podsumowanie ${year}`,
    `rok: ${year}`,
    `wygenerowano: ${generatedOn}`,
    "zrodlo: dzisiaj.fun",
    "---",
    "",
    `# Podsumowanie ${year}`,
    "",
  ];

  const filled = sections.filter((section) => section.stats.length > 0 || (section.tables ?? []).length > 0);
  if (filled.length === 0) {
    lines.push("Brak danych do podsumowania.", "");
    return lines.join("\n");
  }

  for (const section of filled) {
    lines.push(`## ${section.title}`, "");
    for (const stat of section.stats) lines.push(`- **${stat.label}:** ${stat.value}`);
    if (section.stats.length > 0) lines.push("");
    if (section.note) lines.push(`> ${section.note}`, "");
    for (const table of section.tables ?? []) lines.push(...renderTable(table));
  }

  return lines.join("\n");
}
