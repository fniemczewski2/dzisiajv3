// components/year/MediaYearSection.tsx
//
// Podsumowanie roku dla modułu Filmy. Wpisy nie mają daty obejrzenia, więc rokiem jest rok ostatniej
// zmiany wpisu oznaczonego jako obejrzany – sekcja mówi o tym wprost, żeby liczba nie uchodziła za pewną.

import React from "react";
import { Clapperboard } from "lucide-react";
import { summarizeMedia, type MovieYearRow } from "@/lib/yearSummary/media";
import { MonthChart, ShareList, StatTile } from "./YearParts";

const count = (value: number) => value.toLocaleString("pl-PL");
const SHOWN_GENRES = 8;

export default function MediaYearSection({ year, rows }: Readonly<{ year: number; rows: readonly MovieYearRow[] }>) {
  const summary = summarizeMedia(rows);
  if (summary.watched === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <Clapperboard className="h-5 w-5 text-primary" aria-hidden="true" />
        Filmy {year}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Obejrzane pozycje" value={count(summary.watched)} note="po dacie ostatniej zmiany wpisu" />
        {summary.byType.map((type) => (
          <StatTile key={type.name} label={type.name} value={count(type.count)} />
        ))}
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Gatunki</h3>
        <ShareList
          emptyText="Brak obejrzanych pozycji w tym roku."
          rows={summary.byGenre.slice(0, SHOWN_GENRES).map((row) => ({
            name: row.name,
            value: count(row.count),
            share: (row.count / summary.watched) * 100,
          }))}
        />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Obejrzane w miesiącach</h3>
        <MonthChart
          label={`Liczba obejrzanych pozycji w kolejnych miesiącach ${year} roku`}
          format={count}
          bars={summary.byMonth.map((value, month) => ({ month, value }))}
        />
      </div>
    </section>
  );
}
