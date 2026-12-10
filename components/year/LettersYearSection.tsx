// components/year/LettersYearSection.tsx
//
// Podsumowanie roku dla modułu Pisma: sprawy, pisma, kategorie i to, jak organy trzymały się terminów.
// Liczby wylicza lib/yearSummary/letters.ts; wiersze pobiera hooks/db/useYearExtras.ts.

import React from "react";
import { Gavel } from "lucide-react";
import { summarizeLetters, type LetterYearRow } from "@/lib/yearSummary/letters";
import { MonthChart, ShareList, StatTile } from "./YearParts";

const count = (value: number) => value.toLocaleString("pl-PL");

export default function LettersYearSection({
  year,
  rows,
  today,
}: Readonly<{ year: number; rows: readonly LetterYearRow[]; today: string }>) {
  const summary = summarizeLetters(rows, today);
  if (summary.letters === 0) return null;

  const answered = summary.onTime + summary.late;
  const onTimeShare = summary.withTerm === 0 ? null : Math.round((summary.onTime / summary.withTerm) * 100);

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <Gavel className="h-5 w-5 text-primary" aria-hidden="true" />
        Pisma {year}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Sprawy" value={count(summary.cases)} />
        <StatTile label="Pisma" value={count(summary.letters)} />
        <StatTile
          label="Odpowiedzi w terminie"
          value={onTimeShare === null ? "brak danych" : `${onTimeShare}%`}
          note={summary.withTerm > 0 ? `z ${count(summary.withTerm)} pism z terminem` : undefined}
        />
        <StatTile
          label="Mediana czasu odpowiedzi"
          value={summary.medianResponseDays === null ? "brak danych" : `${summary.medianResponseDays} dni`}
          note={answered > 0 ? `z ${count(answered)} odpowiedzi` : undefined}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Odpowiedź po terminie" value={count(summary.late)} />
        <StatTile label="Termin minął bez odpowiedzi" value={count(summary.overdue)} />
        <StatTile label="Czeka, termin biegnie" value={count(summary.awaiting)} />
        <StatTile label="Bez wyznaczonego terminu" value={count(summary.letters - summary.withTerm)} />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Kategorie</h3>
        <ShareList
          emptyText="Brak pism w tym roku."
          rows={summary.byCategory.map((row) => ({
            name: row.name,
            value: count(row.count),
            share: (row.count / summary.letters) * 100,
          }))}
        />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Pisma w miesiącach</h3>
        <MonthChart
          label={`Liczba pism w kolejnych miesiącach ${year} roku`}
          format={count}
          bars={summary.byMonth.map((value, month) => ({ month, value }))}
        />
      </div>
    </section>
  );
}
