// pages/year.tsx
//
// Podsumowanie roku: osobna sekcja na moduł, każda liczy swoje dane dopiero po wybraniu roku.
// Sekcja modułu wyłączonego w Ustawieniach nie powstaje i nie pobiera danych – decyzja zapada tutaj,
// w jednym miejscu, a komponenty dostają gotowe wiersze albo nie są renderowane.
// Zdrowie i nastrój wymagają dodatkowo zgody na przetwarzanie tych danych.

import LoadGate from "@/components/ui/LoadGate";
import React, { useState } from "react";
import dynamic from "next/dynamic";
import Seo from "@/components/ui/SEO";
import { getAppDate } from "@/lib/dateUtils";
import { useEnabledModules } from "@/hooks/useEnabledModules";
import { useSettings } from "@/hooks/db/useSettings";
import { useHealthConsent } from "@/hooks/useHealthConsent";
import { useMoodConsent } from "@/hooks/useMoodConsent";
import { useYearExtras } from "@/hooks/db/useYearExtras";
import { useYearCounts } from "@/hooks/db/useYearCounts";
import YearExportButton from "@/components/year/YearExportButton";
import { YEAR_SUMMARY_FIRST_YEAR } from "@/config/limits";

const TrainsYearSection = dynamic(() => import("@/components/year/TrainsYearSection"), { ssr: false });
const FinanceYearSection = dynamic(() => import("@/components/year/FinanceYearSection"), { ssr: false });
const ActivityYearSection = dynamic(() => import("@/components/year/ActivityYearSection"), { ssr: false });
const LettersYearSection = dynamic(() => import("@/components/year/LettersYearSection"), { ssr: false });
const CalendarYearSection = dynamic(() => import("@/components/year/CalendarYearSection"), { ssr: false });
const HealthYearSection = dynamic(() => import("@/components/year/HealthYearSection"), { ssr: false });
const MediaYearSection = dynamic(() => import("@/components/year/MediaYearSection"), { ssr: false });
const ProgressYearSection = dynamic(() => import("@/components/year/ProgressYearSection"), { ssr: false });
const ModulesYearSection = dynamic(() => import("@/components/year/ModulesYearSection"), { ssr: false });

/** Zapytania sekcji – po nieudanym pobraniu podsumowanie byłoby zaniżone. */
const YEAR_QUERIES = [
  "year-tasks",
  "year-habits",
  "year-work",
  "year-letters",
  "year-events",
  "year-health",
  "year-moods",
  "year-media",
  "year-progress",
  "year-counts",
  "trains-year",
  "transactions",
  "budget-categories",
];

export default function YearPage() {
  const thisYear = Number(getAppDate().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const { isEnabled } = useEnabledModules();
  const { settings } = useSettings();
  const health = useHealthConsent();
  const mood = useMoodConsent();
  const today = getAppDate();

  const years: number[] = [];
  for (let y = thisYear; y >= YEAR_SUMMARY_FIRST_YEAR; y -= 1) years.push(y);

  // Jedno miejsce decyduje, które sekcje w ogóle powstają: moduł wyłączony w Ustawieniach nie
  // pobiera danych i nie zajmuje miejsca na stronie.
  const activity = {
    tasks: isEnabled("/tasks"),
    habits: settings.show_habits !== false,
    work: isEnabled("/worklogs"),
  };
  const trains = isEnabled("/trains");
  const finance = isEnabled("/bills");
  const extraModules = {
    letters: isEnabled("/notes/letters"),
    events: isEnabled("/calendar"),
    health: isEnabled("/health") && health.hasConsent,
    moods: settings.show_mood_tracker !== false && mood.status === "granted",
    media: isEnabled("/notes/movies"),
    progress: isEnabled("/streaks"),
  };
  const extras = useYearExtras({ year, ...extraModules });
  // Moduły bez własnej sekcji: samo zliczenie wpisów (lib/yearSummary/counts.ts).
  const { counts } = useYearCounts(year, isEnabled);
  const anySection =
    trains ||
    finance ||
    counts.length > 0 ||
    Object.values(activity).some(Boolean) ||
    Object.values(extraModules).some(Boolean);

  return (
    <>
      <Seo
        title="Dane"
        description="Zobacz swój rok w liczbach: przejazdy pociągiem, przebyte kilometry, przychody i wydatki w podziale na kategorie oraz porównanie z rokiem poprzednim."
        canonical="https://www.dzisiaj.fun/year"
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Dane</h1>
        <div className="flex items-center gap-2">
          <label htmlFor="year-select" className="text-sm text-text-secondary">
            Rok:
          </label>
          <select
            id="year-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field w-28"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-8">
        <LoadGate queries={YEAR_QUERIES} message="Nie udało się pobrać części danych. Podsumowanie jest niepełne." />
        <ActivityYearSection year={year} modules={activity} />
        {extraModules.progress && <ProgressYearSection year={year} rows={extras.progress} today={today} />}
        {extraModules.letters && <LettersYearSection year={year} rows={extras.letters} today={today} />}
        {extraModules.events && <CalendarYearSection year={year} rows={extras.events} />}
        {(extraModules.health || extraModules.moods) && (
          <HealthYearSection
            year={year}
            health={extras.health}
            moods={extras.moods}
            moodOptions={settings.mood_options ?? []}
          />
        )}
        {extraModules.media && <MediaYearSection year={year} rows={extras.media} />}
        {trains && <TrainsYearSection year={year} />}
        <ModulesYearSection year={year} counts={counts} />
        {finance && <FinanceYearSection year={year} />}
        {anySection && !extras.fetching && (
          <LoadGate queries={YEAR_QUERIES}>
            <div className="flex justify-end">
              <YearExportButton year={year} />
            </div>
          </LoadGate>
        )}
        {!anySection && (
          <p className="text-sm text-text-secondary">
            Wszystkie moduły objęte podsumowaniem są wyłączone. Włącz je w Ustawieniach, żeby zobaczyć rok w liczbach.
          </p>
        )}
      </div>
    </>
  );
}
