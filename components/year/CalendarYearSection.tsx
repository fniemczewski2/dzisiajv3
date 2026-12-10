// components/year/CalendarYearSection.tsx
//
// Podsumowanie roku dla Kalendarza: liczba wydarzeń, kategorie, rozkład na miesiące i dni tygodnia.
// Wydarzenie cykliczne liczy się raz, w dniu rozpoczęcia serii – w bazie jest jednym wierszem,
// a rozwijanie serii na potrzeby statystyki dawałoby liczbę zależną od zakresu podglądu.

import React from "react";
import { CalendarDays } from "lucide-react";
import { summarizeEvents, WEEKDAY_NAMES, type EventYearRow } from "@/lib/yearSummary/events";
import { MonthChart, ShareList, StatTile } from "./YearParts";

const count = (value: number) => value.toLocaleString("pl-PL");
const MONTH_NAMES = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];

export default function CalendarYearSection({ year, rows }: Readonly<{ year: number; rows: readonly EventYearRow[] }>) {
  const summary = summarizeEvents(rows);
  if (summary.total === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
        Kalendarz {year}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Wydarzenia" value={count(summary.total)} note="wydarzenie cykliczne liczone raz" />
        <StatTile
          label="Najbardziej zajęty miesiąc"
          value={summary.busiestMonth === null ? "brak danych" : MONTH_NAMES[summary.busiestMonth]}
          note={summary.busiestMonth === null ? undefined : `${count(summary.byMonth[summary.busiestMonth])} wydarzeń`}
        />
        <StatTile
          label="Najczęstszy dzień tygodnia"
          value={summary.busiestWeekday === null ? "brak danych" : WEEKDAY_NAMES[summary.busiestWeekday]}
          note={
            summary.busiestWeekday === null ? undefined : `${count(summary.byWeekday[summary.busiestWeekday])} wydarzeń`
          }
        />
        <StatTile
          label="Najpełniejszy dzień"
          value={summary.busiestDay ? summary.busiestDay.date : "brak danych"}
          note={summary.busiestDay ? `${count(summary.busiestDay.count)} wydarzeń` : undefined}
        />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Kategorie</h3>
        <ShareList
          emptyText="Brak wydarzeń w tym roku."
          rows={summary.byCategory.map((row) => ({
            name: row.name,
            value: count(row.count),
            share: (row.count / summary.total) * 100,
          }))}
        />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold text-text">Wydarzenia w miesiącach</h3>
        <MonthChart
          label={`Liczba wydarzeń w kolejnych miesiącach ${year} roku`}
          format={count}
          bars={summary.byMonth.map((value, month) => ({ month, value }))}
        />
      </div>
    </section>
  );
}
