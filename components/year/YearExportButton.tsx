// components/year/YearExportButton.tsx
//
// Pobranie całego podsumowania jako plik Markdown (do Obsidiana). Dane bierzemy z pamięci zapytań
// TanStack Query – dokładnie te, które są już wczytane na stronie – więc kliknięcie nie wywołuje
// żadnego nowego zapytania i plik odpowiada temu, co widać. Sekcja, która nie została wczytana
// (moduł wyłączony), po prostu się w pliku nie pojawia.
//
// Klucze zapytań powtarzają te z hooków (useYearActivity, useTrainsForYear, useFinance,
// useBudgetCategories, useYearExtras) – zmiana klucza w hooku wymaga zmiany także tutaj.

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { downloadBlob } from "@/lib/letterArchive";
import { buildYearReport, yearReportFileName, type ReportSection } from "@/lib/yearSummary/report";
import {
  summarizeHabits,
  summarizeMeals,
  summarizeTasks,
  summarizeWork,
  type HabitRow,
  type MealRow,
  type TaskRow,
  type WorkRow,
} from "@/lib/yearSummary/activity";
import { summarizeTrains, relationKey } from "@/lib/yearSummary/trains";
import { summarizeFinance } from "@/lib/yearSummary/finance";
import { summarizeLetters, type LetterYearRow } from "@/lib/yearSummary/letters";
import { summarizeEvents, WEEKDAY_NAMES, type EventYearRow } from "@/lib/yearSummary/events";
import { summarizeHealth, summarizeMoods, type HealthDayRow, type MoodYearRow } from "@/lib/yearSummary/health";
import { summarizeMedia, type MovieYearRow } from "@/lib/yearSummary/media";
import { summarizeProgress, type StreakYearRow } from "@/lib/yearSummary/progress";
import { formatMinutes, formatSteps } from "@/lib/health/format";
import { LEGACY_HABITS, resolveHabits } from "@/lib/habits";
import { formatPln } from "@/lib/finance";
import { MEAL_SLOT_LABELS, type MealSlot } from "@/types/meals";
import type { TrackedTrain } from "@/types/transport";
import type { Transaction } from "@/types/finance";
import type { BudgetCategory } from "@/types/bills";
import { getAppDate } from "@/lib/dateUtils";

const count = (value: number) => value.toLocaleString("pl-PL");
const hours = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} h`;

const namedRows = (rows: readonly { name: string; count: number }[]) =>
  rows.map((row) => [row.name, count(row.count)] as const);

export default function YearExportButton({ year }: Readonly<{ year: number }>) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { settings } = useSettings();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const userId = user?.id ?? null;

  const cached = <T,>(key: unknown[]): T | undefined => queryClient.getQueryData<T>(key);

  const collect = (): ReportSection[] => {
    const today = getAppDate();
    const sections: ReportSection[] = [];

    const tasks = cached<TaskRow[]>(["year-tasks", userId, year]);
    if (tasks && tasks.length > 0) {
      const s = summarizeTasks(tasks);
      sections.push({
        title: "Zadania",
        stats: [
          { label: "Zadania", value: count(s.created) },
          { label: "Wykonane", value: count(s.done) },
          { label: "Skuteczność", value: s.completion === null ? "brak danych" : `${Math.round(s.completion)}%` },
        ],
        tables: [{ title: "Kategorie", headers: ["Kategoria", "Zadania"], rows: namedRows(s.byCategory) }],
      });
    }

    const habits = cached<HabitRow[]>(["year-habits", userId, year]);
    if (habits && habits.length > 0) {
      const s = summarizeHabits(habits);
      const habitLabels = new Map([...LEGACY_HABITS, ...resolveHabits(settings)].map((h) => [h.id, h.label]));
      sections.push({
        title: "Nawyki",
        stats: [
          { label: "Dni z odhaczonym nawykiem", value: count(s.days) },
          { label: "Odhaczenia razem", value: count(s.checks) },
          { label: "Najdłuższa seria", value: `${count(s.longestStreak)} dni` },
          { label: "Woda", value: `${s.water.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} l` },
        ],
        tables: [
          {
            title: "Nawyki",
            headers: ["Nawyk", "Odhaczenia"],
            // habits_done trzyma identyfikatory; nawyk usunięty z ustawień nie ma już etykiety.
            rows: s.byHabit.map((row) => [habitLabels.get(row.id) ?? "Usunięty nawyk", count(row.count)]),
          },
        ],
      });
    }

    const work = cached<WorkRow[]>(["year-work", userId, year]);
    if (work && work.length > 0) {
      const s = summarizeWork(work);
      sections.push({
        title: "Czas pracy",
        stats: [
          { label: "Godziny", value: hours(s.hours) },
          { label: "Dni pracy", value: count(s.days) },
          { label: "Najdłuższy dzień", value: hours(s.longestDay) },
        ],
      });
    }

    const meals = cached<MealRow[]>(["year-meals", userId, year]);
    if (meals && meals.length > 0) {
      const s = summarizeMeals(meals);
      sections.push({
        title: "Posiłki",
        stats: [
          { label: "Zapisane posiłki", value: count(s.meals) },
          { label: "Dni z wpisem", value: count(s.days) },
        ],
        tables: [
          {
            title: "Pory dnia",
            headers: ["Pora", "Posiłki"],
            rows: s.bySlot.map((row) => [MEAL_SLOT_LABELS[row.name as MealSlot] ?? row.name, count(row.count)]),
          },
          { title: "Najczęstsze dania", headers: ["Danie", "Razem"], rows: namedRows(s.topDishes) },
        ],
      });
    }

    const trains = cached<TrackedTrain[]>(["trains-year", userId, year]);
    if (trains && trains.length > 0) {
      const distances = cached<Array<{ from_station: string; to_station: string; distance_km: number | null }>>([
        "train-distances",
        userId,
      ]);
      const known = new Map<string, number>();
      for (const row of distances ?? []) {
        if (!row.distance_km || row.distance_km <= 0) continue;
        const key = relationKey(row.from_station, row.to_station);
        known.set(key, Math.max(known.get(key) ?? 0, row.distance_km));
      }
      const s = summarizeTrains(trains, year, known);
      sections.push({
        title: "Pociągi",
        stats: [
          { label: "Przejazdy", value: count(s.rides) },
          { label: "Kilometry", value: `${count(Math.round(s.km))} km` },
          { label: "Przejazdy bez danych o odległości", value: count(s.ridesWithoutKm) },
          {
            label: "Punktualne",
            value: s.measured === 0 ? "brak danych" : `${Math.round((s.onTime / s.measured) * 100)}%`,
          },
          {
            label: "Średnie opóźnienie",
            value: s.averageDelay === null ? "brak danych" : `${s.averageDelay.toFixed(1)} min`,
          },
        ],
        tables: [
          {
            title: "Najczęstsze trasy",
            headers: ["Trasa", "Przejazdy"],
            rows: s.topRoutes.map((row) => [row.route, count(row.count)]),
          },
        ],
      });
    }

    const transactions = cached<Transaction[]>(["transactions", userId, `${year}-01-01`, `${year}-12-31`]);
    if (transactions && transactions.length > 0) {
      const categories = cached<BudgetCategory[]>(["budget-categories", userId, year]) ?? [];
      const s = summarizeFinance({
        year,
        transactions,
        categories,
        listedCategories: settings.year_report_categories ?? [],
      });
      sections.push({
        title: "Finanse",
        stats: [
          { label: "Przychody", value: formatPln(s.income) },
          { label: "Wydatki", value: formatPln(s.expense) },
          { label: "Bilans", value: formatPln(s.balance) },
        ],
        tables: [
          {
            title: "Wydatki według kategorii",
            headers: ["Kategoria", "Kwota"],
            rows: s.expenseByCategory.map((row) => [row.name, formatPln(row.amount)]),
          },
        ],
      });
    }

    const letters = cached<LetterYearRow[]>(["year-letters", userId, year]);
    if (letters && letters.length > 0) {
      const s = summarizeLetters(letters, today);
      sections.push({
        title: "Pisma",
        stats: [
          { label: "Sprawy", value: count(s.cases) },
          { label: "Pisma", value: count(s.letters) },
          {
            label: "Odpowiedzi w terminie",
            value: s.withTerm === 0 ? "brak danych" : `${Math.round((s.onTime / s.withTerm) * 100)}%`,
          },
          { label: "Po terminie", value: count(s.late) },
          { label: "Termin minął bez odpowiedzi", value: count(s.overdue) },
          {
            label: "Mediana czasu odpowiedzi",
            value: s.medianResponseDays === null ? "brak danych" : `${s.medianResponseDays} dni`,
          },
        ],
        tables: [{ title: "Kategorie", headers: ["Kategoria", "Pisma"], rows: namedRows(s.byCategory) }],
      });
    }

    const events = cached<EventYearRow[]>(["year-events", userId, year]);
    if (events && events.length > 0) {
      const s = summarizeEvents(events);
      sections.push({
        title: "Kalendarz",
        note: "Wydarzenie cykliczne liczone raz, w dniu rozpoczęcia serii.",
        stats: [
          { label: "Wydarzenia", value: count(s.total) },
          {
            label: "Najczęstszy dzień tygodnia",
            value: s.busiestWeekday === null ? "brak danych" : WEEKDAY_NAMES[s.busiestWeekday],
          },
          {
            label: "Najpełniejszy dzień",
            value: s.busiestDay ? `${s.busiestDay.date} (${count(s.busiestDay.count)})` : "brak danych",
          },
        ],
        tables: [{ title: "Kategorie", headers: ["Kategoria", "Wydarzenia"], rows: namedRows(s.byCategory) }],
      });
    }

    const health = cached<HealthDayRow[]>(["year-health", userId, year]);
    const moods = cached<MoodYearRow[]>(["year-moods", userId, year]);
    if ((health && health.length > 0) || (moods && moods.length > 0)) {
      const body = summarizeHealth(health ?? []);
      const mood = summarizeMoods(moods ?? [], settings.mood_options ?? []);
      sections.push({
        title: "Zdrowie i nastrój",
        stats: [
          { label: "Kroki razem", value: formatSteps(body.totalSteps) },
          { label: "Średnio dziennie", value: body.avgSteps === null ? "brak danych" : formatSteps(body.avgSteps) },
          {
            label: "Średnia długość snu",
            value: body.avgSleepMinutes === null ? "brak danych" : formatMinutes(body.avgSleepMinutes),
          },
          { label: "Dni z wpisem nastroju", value: count(mood.days) },
        ],
        tables: [{ title: "Nastroje", headers: ["Nastrój", "Dni"], rows: namedRows(mood.byMood) }],
      });
    }

    const media = cached<MovieYearRow[]>(["year-media", userId, year]);
    if (media && media.length > 0) {
      const s = summarizeMedia(media);
      sections.push({
        title: "Filmy",
        note: "Rok obejrzenia przybliżony datą ostatniej zmiany wpisu – tabela nie ma daty obejrzenia.",
        stats: [{ label: "Obejrzane pozycje", value: count(s.watched) }],
        tables: [{ title: "Gatunki", headers: ["Gatunek", "Pozycje"], rows: namedRows(s.byGenre) }],
      });
    }

    const progress = cached<StreakYearRow[]>(["year-progress", userId]);
    if (progress && progress.length > 0) {
      const s = summarizeProgress(progress, year, today);
      sections.push({
        title: "Postępy",
        stats: [
          { label: "Serie", value: count(s.streaks.length) },
          { label: "Rozpoczęte w tym roku", value: count(s.startedThisYear) },
        ],
        tables: [
          {
            title: "Wszystkie serie",
            headers: ["Seria", "Od", "W tym roku", "Razem"],
            rows: s.streaks.map((streak) => [
              streak.name,
              streak.startDate,
              `${count(streak.daysInYear)} dni`,
              `${count(streak.days)} dni`,
            ]),
          },
        ],
      });
    }

    return sections;
  };

  const download = () => {
    setBusy(true);
    try {
      const sections = collect();
      if (sections.length === 0) {
        toast.error("Brak wczytanych danych do zapisania.");
        return;
      }
      const markdown = buildYearReport(year, sections, getAppDate());
      downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), yearReportFileName(year));
      toast.success("Pobrano podsumowanie");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-text-secondary transition-colors hover:text-text disabled:opacity-60"
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      Pobierz jako Markdown
    </button>
  );
}
