// components/year/HealthYearSection.tsx
//
// Podsumowanie roku dla Zdrowia i nastroju: kroki, sen i wpisy nastroju. Sekcja powstaje tylko wtedy,
// gdy moduł jest włączony i jest zgoda na przetwarzanie tych danych – decyduje o tym pages/year.tsx.
// Średnie liczą się po dniach z pomiarem (lib/yearSummary/health.ts), nie po wszystkich dniach roku.

import { formatDatePl } from "@/lib/dateUtils";
import React from "react";
import { HeartPulse } from "lucide-react";
import { summarizeHealth, summarizeMoods, type HealthDayRow, type MoodYearRow } from "@/lib/yearSummary/health";
import { formatMinutes, formatSteps } from "@/lib/health/format";
import type { MoodOption } from "@/types/moods";
import { MonthChart, ShareList, StatTile } from "./YearParts";

const count = (value: number) => value.toLocaleString("pl-PL");

export default function HealthYearSection({
  year,
  health,
  moods,
  moodOptions,
}: Readonly<{
  year: number;
  health: readonly HealthDayRow[];
  moods: readonly MoodYearRow[];
  moodOptions: readonly MoodOption[];
}>) {
  const body = summarizeHealth(health);
  const mood = summarizeMoods(moods, moodOptions);
  if (body.daysWithSteps === 0 && body.daysWithSleep === 0 && mood.days === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <HeartPulse className="h-5 w-5 text-primary" aria-hidden="true" />
        Zdrowie i nastrój {year}
      </h2>

      {body.daysWithSteps > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Kroki razem"
              value={formatSteps(body.totalSteps)}
              note={`z ${count(body.daysWithSteps)} dni z pomiarem`}
            />
            <StatTile
              label="Średnio dziennie"
              value={body.avgSteps === null ? "brak danych" : formatSteps(body.avgSteps)}
            />
            <StatTile
              label="Najwięcej jednego dnia"
              value={body.bestStepsDay ? formatSteps(body.bestStepsDay.steps) : "brak danych"}
              note={body.bestStepsDay ? formatDatePl(body.bestStepsDay.date) : undefined}
            />
            <StatTile
              label="Średnia długość snu"
              value={body.avgSleepMinutes === null ? "brak danych" : formatMinutes(body.avgSleepMinutes)}
              note={body.daysWithSleep > 0 ? `z ${count(body.daysWithSleep)} nocy` : undefined}
            />
          </div>

          <div className="card space-y-3 p-4">
            <h3 className="text-sm font-bold text-text">Średnie kroki w miesiącach</h3>
            <MonthChart
              label={`Średnia dzienna liczba kroków w kolejnych miesiącach ${year} roku`}
              format={formatSteps}
              bars={body.stepsByMonth.map((value, month) => ({ month, value }))}
            />
          </div>
        </>
      )}

      {body.daysWithSleep > 0 && (
        <div className="card space-y-3 p-4">
          <h3 className="text-sm font-bold text-text">Średni sen w miesiącach</h3>
          <MonthChart
            label={`Średnia długość snu w kolejnych miesiącach ${year} roku`}
            format={formatMinutes}
            bars={body.sleepByMonth.map((value, month) => ({ month, value }))}
          />
        </div>
      )}

      {mood.days > 0 && (
        <div className="card space-y-3 p-4">
          <h3 className="text-sm font-bold text-text">Nastrój: {count(mood.days)} dni z wpisem</h3>
          <ShareList
            emptyText="Brak wpisów nastroju w tym roku."
            rows={mood.byMood.map((row) => ({
              name: row.name,
              value: count(row.count),
              share:
                (row.count /
                  Math.max(
                    1,
                    mood.byMood.reduce((sum, r) => sum + r.count, 0)
                  )) *
                100,
            }))}
          />
        </div>
      )}
    </section>
  );
}
