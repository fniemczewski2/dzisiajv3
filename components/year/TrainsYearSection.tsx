// components/year/TrainsYearSection.tsx
//
// Podsumowanie roku dla modułu Pociągi: liczba przejazdów, kilometry, najczęstsze trasy i pociągi,
// punktualność, największe opóźnienie i rozkład miesięczny – z porównaniem do roku poprzedniego.
// Liczby wylicza lib/yearSummary/trains.ts.

import { useLoadFailure } from "@/hooks/useLoadFailure";
import { formatDatePl } from "@/lib/dateUtils";
import React from "react";
import { TrainFront } from "lucide-react";
import { useTrainsForYear } from "@/hooks/db/useTrainsForYear";
import { summarizeTrains, yearChange, PUNCTUALITY_THRESHOLD_MIN } from "@/lib/yearSummary/trains";
import { Change, MonthChart, ShareList, StatTile } from "./YearParts";
import { SkeletonList } from "@/components/ui/Skeleton";

const TRAIN_QUERIES = ["trains-year"];
const km = (value: number) => `${Math.round(value).toLocaleString("pl-PL")} km`;
const minutes = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} min`;

export default function TrainsYearSection({ year }: Readonly<{ year: number }>) {
  const current = useTrainsForYear(year);
  const previous = useTrainsForYear(year - 1);

  // Komunikat o awarii jest na górze strony (pages/year.tsx).
  const { failed } = useLoadFailure(TRAIN_QUERIES);
  if (failed) return null;
  if (current.fetching) return <SkeletonList count={3} variant="row" />;

  const now = summarizeTrains(current.trains, year, current.knownRelations);
  const before = summarizeTrains(previous.trains, year - 1, previous.knownRelations);
  const hasPrevious = before.rides > 0;

  if (now.rides === 0) {
    return <p className="text-sm text-text-secondary">Brak zapisanych przejazdów w {year} roku.</p>;
  }

  const punctuality = now.measured === 0 ? null : (now.onTime / now.measured) * 100;
  const punctualityBefore = before.measured === 0 ? null : (before.onTime / before.measured) * 100;

  // Podpis wykresu: sam rok albo rok z poprzednim, gdy jest z czym porównywać.
  const comparedYears = hasPrevious ? `${year} i ${year - 1}` : String(year);

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <TrainFront className="h-5 w-5 text-primary" aria-hidden="true" />
        Pociągi {year}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Przejazdy" value={now.rides.toLocaleString("pl-PL")}>
          {hasPrevious && <Change percent={yearChange(now.rides, before.rides)} />}
        </StatTile>
        <StatTile
          label="Kilometry"
          value={km(now.km)}
          note={now.ridesWithoutKm > 0 ? `bez danych: ${now.ridesWithoutKm} przejazdów` : undefined}
        >
          {hasPrevious && before.km > 0 && <Change percent={yearChange(now.km, before.km)} />}
        </StatTile>
        <StatTile
          label={`Punktualność (do ${PUNCTUALITY_THRESHOLD_MIN} min)`}
          value={punctuality === null ? "brak danych" : `${Math.round(punctuality)}%`}
          note={now.measured > 0 ? `z ${now.measured} zmierzonych przejazdów` : undefined}
        >
          {punctuality !== null && punctualityBefore !== null && <Change percent={punctuality - punctualityBefore} />}
        </StatTile>
        <StatTile
          label="Średnie opóźnienie"
          value={now.averageDelay === null ? "brak danych" : minutes(now.averageDelay)}
        >
          {now.averageDelay !== null && before.averageDelay !== null && (
            <Change percent={yearChange(now.averageDelay, before.averageDelay)} goodWhenLower />
          )}
        </StatTile>
      </div>

      {now.worst && (
        <div className="rounded-xl border border-warning-line bg-warning-soft p-3">
          <p className="text-xs text-text-secondary">Największe opóźnienie</p>
          <p className="text-sm font-semibold text-text tabular-nums">
            {now.worst.label}, {formatDatePl(now.worst.date)}: {now.worst.delay} min
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-3">
          <h3 className="mb-2 text-sm font-semibold text-text">Najczęstsze trasy</h3>
          <ShareList
            emptyText="Brak przejazdów."
            rows={now.topRoutes.map((r) => ({
              name: r.route,
              value: `${r.count}×`,
              share: (r.count / now.rides) * 100,
            }))}
          />
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <h3 className="mb-2 text-sm font-semibold text-text">Najczęstsze pociągi</h3>
          <ShareList
            emptyText="Brak przejazdów."
            rows={now.topTrains.map((r) => ({
              name: r.route,
              value: `${r.count}×`,
              share: (r.count / now.rides) * 100,
            }))}
          />
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-3">
        <h3 className="mb-2 text-sm font-semibold text-text">Przejazdy w miesiącach</h3>
        <MonthChart
          label={`Przejazdy w miesiącach ${comparedYears}`}
          format={(v) => `${v} przejazdów`}
          bars={now.byMonth.map((value, month) => ({
            month,
            value,
            previous: hasPrevious ? before.byMonth[month] : null,
          }))}
        />
      </div>
    </section>
  );
}
