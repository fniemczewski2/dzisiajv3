// components/year/ProgressYearSection.tsx
//
// Podsumowanie roku dla modułu Postępy: wszystkie serie z liczbą dni. Okres kończy się 31 grudnia
// wybranego roku albo dzisiaj, jeśli rok jeszcze trwa (lib/yearSummary/progress.ts).

import { formatDatePl } from "@/lib/dateUtils";
import React from "react";
import { Target } from "lucide-react";
import { summarizeProgress, type StreakYearRow } from "@/lib/yearSummary/progress";
import { StatTile } from "./YearParts";

const count = (value: number) => value.toLocaleString("pl-PL");
const days = (value: number) => `${count(value)} dni`;

export default function ProgressYearSection({
  year,
  rows,
  today,
}: Readonly<{ year: number; rows: readonly StreakYearRow[]; today: string }>) {
  const summary = summarizeProgress(rows, year, today);
  if (summary.streaks.length === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <Target className="h-5 w-5 text-primary" aria-hidden="true" />
        Postępy {year}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Serie" value={count(summary.streaks.length)} />
        <StatTile label="Rozpoczęte w tym roku" value={count(summary.startedThisYear)} />
        <StatTile
          label="Najdłuższa"
          value={summary.longest ? days(summary.longest.days) : "brak danych"}
          note={summary.longest?.name}
        />
      </div>

      <div className="card p-4">
        <table className="w-full text-sm">
          <caption className="sr-only">Wszystkie serie na koniec {year} roku</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-text-secondary">
              <th scope="col" className="py-1 font-bold">
                Seria
              </th>
              <th scope="col" className="py-1 font-bold">
                Od
              </th>
              <th scope="col" className="py-1 text-right font-bold">
                W tym roku
              </th>
              <th scope="col" className="py-1 text-right font-bold">
                Razem
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.streaks.map((streak) => (
              <tr key={`${streak.name}-${streak.startDate}`} className="border-b border-line last:border-b-0">
                <th scope="row" className="py-1.5 text-left font-normal text-text">
                  {streak.name}
                </th>
                <td className="py-1.5 text-text-secondary tabular-nums">{formatDatePl(streak.startDate)}</td>
                <td className="py-1.5 text-right text-text-secondary tabular-nums">{days(streak.daysInYear)}</td>
                <td className="py-1.5 text-right font-semibold text-text tabular-nums">{days(streak.days)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
