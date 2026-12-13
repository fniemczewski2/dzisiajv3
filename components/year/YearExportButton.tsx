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
import type { YearCount } from "@/hooks/db/useYearCounts";
import { formatMinutes, formatSteps } from "@/lib/health/format";
import { LEGACY_HABITS, resolveHabits } from "@/lib/habits";
import { formatPln } from "@/lib/finance";
import { MEAL_SLOT_LABELS, type MealSlot } from "@/types/meals";
import type { TrackedTrain } from "@/types/transport";
import type { Transaction } from "@/types/finance";
import type { Settings } from "@/types/settings";
import type { MoodOption } from "@/types/moods";
import type { BudgetCategory } from "@/types/bills";
import { getAppDate } from "@/lib/dateUtils";

const count = (value: number) => value.toLocaleString("pl-PL");
const hours = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} h`;

const namedRows = (rows: readonly { name: string; count: number }[]) =>
  rows.map((row) => [row.name, count(row.count)] as const);

/** Wiersz odległości z pamięci zapytania ["train-distances", …] (hooks/db/useTrainsForYear.ts). */
interface DistanceRow {
  from_station: string;
  to_station: string;
  distance_km: number | null;
}

// Każda sekcja powstaje z już wczytanych wierszy; pusty zestaw nie tworzy sekcji.

function tasksSection(rows: TaskRow[]): ReportSection {
  const s = summarizeTasks(rows);
  return {
    title: "Zadania",
    stats: [
      { label: "Zadania", value: count(s.created) },
      { label: "Wykonane", value: count(s.done) },
      { label: "Skuteczność", value: s.completion === null ? "brak danych" : `${Math.round(s.completion)}%` },
    ],
    tables: [{ title: "Kategorie", headers: ["Kategoria", "Zadania"], rows: namedRows(s.byCategory) }],
  };
}

function habitsSection(rows: HabitRow[], settings: Settings): ReportSection {
  const s = summarizeHabits(rows);
  const labels = new Map([...LEGACY_HABITS, ...resolveHabits(settings)].map((h) => [h.id, h.label]));
  return {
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
        rows: s.byHabit.map((row) => [labels.get(row.id) ?? "Usunięty nawyk", count(row.count)]),
      },
    ],
  };
}

function workSection(rows: WorkRow[]): ReportSection {
  const s = summarizeWork(rows);
  return {
    title: "Czas pracy",
    stats: [
      { label: "Godziny", value: hours(s.hours) },
      { label: "Dni pracy", value: count(s.days) },
      { label: "Najdłuższy dzień", value: hours(s.longestDay) },
    ],
  };
}

function mealsSection(rows: MealRow[]): ReportSection {
  const s = summarizeMeals(rows);
  return {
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
  };
}

function trainsSection(rows: TrackedTrain[], distances: DistanceRow[], year: number): ReportSection {
  const known = new Map<string, number>();
  for (const row of distances) {
    if (!row.distance_km || row.distance_km <= 0) continue;
    const key = relationKey(row.from_station, row.to_station);
    known.set(key, Math.max(known.get(key) ?? 0, row.distance_km));
  }
  const s = summarizeTrains(rows, year, known);
  return {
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
  };
}

function financeSection(
  transactions: Transaction[],
  categories: BudgetCategory[],
  listedCategories: string[],
  year: number
): ReportSection {
  const s = summarizeFinance({ year, transactions, categories, listedCategories });
  return {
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
  };
}

function lettersSection(rows: LetterYearRow[], today: string): ReportSection {
  const s = summarizeLetters(rows, today);
  return {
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
  };
}

function calendarSection(rows: EventYearRow[]): ReportSection {
  const s = summarizeEvents(rows);
  return {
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
  };
}

function healthSection(health: HealthDayRow[], moods: MoodYearRow[], options: MoodOption[]): ReportSection {
  const body = summarizeHealth(health);
  const mood = summarizeMoods(moods, options);
  return {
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
  };
}

function mediaSection(rows: MovieYearRow[]): ReportSection {
  const s = summarizeMedia(rows);
  return {
    title: "Filmy",
    stats: [{ label: "Obejrzane pozycje", value: count(s.watched) }],
    tables: [{ title: "Gatunki", headers: ["Gatunek", "Pozycje"], rows: namedRows(s.byGenre) }],
  };
}

function modulesSection(counts: YearCount[]): ReportSection {
  return {
    title: "Pozostałe moduły",
    stats: [],
    tables: [
      {
        title: "Wpisy w roku",
        headers: ["Moduł", "Wpisy"],
        rows: counts.filter((row) => row.count > 0).map((row) => [row.source.label, count(row.count)]),
      },
    ],
  };
}

function progressSection(rows: StreakYearRow[], year: number, today: string): ReportSection {
  const s = summarizeProgress(rows, year, today);
  return {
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
  };
}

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
    /** Sekcja powstaje tylko z niepustego zestawu wierszy – moduł wyłączony nie ma nic w pamięci zapytań. */
    const add = <T,>(rows: T[] | undefined, build: (items: T[]) => ReportSection) => {
      if (rows && rows.length > 0) sections.push(build(rows));
    };

    add(cached<TaskRow[]>(["year-tasks", userId, year]), tasksSection);
    add(cached<HabitRow[]>(["year-habits", userId, year]), (rows) => habitsSection(rows, settings));
    add(cached<WorkRow[]>(["year-work", userId, year]), workSection);
    add(cached<MealRow[]>(["year-meals", userId, year]), mealsSection);
    add(cached<TrackedTrain[]>(["trains-year", userId, year]), (rows) =>
      trainsSection(rows, cached<DistanceRow[]>(["train-distances", userId]) ?? [], year)
    );
    add(cached<Transaction[]>(["transactions", userId, `${year}-01-01`, `${year}-12-31`]), (rows) =>
      financeSection(
        rows,
        cached<BudgetCategory[]>(["budget-categories", userId, year]) ?? [],
        settings.year_report_categories ?? [],
        year
      )
    );
    add(cached<LetterYearRow[]>(["year-letters", userId, year]), (rows) => lettersSection(rows, today));
    add(cached<EventYearRow[]>(["year-events", userId, year]), calendarSection);

    const health = cached<HealthDayRow[]>(["year-health", userId, year]) ?? [];
    const moods = cached<MoodYearRow[]>(["year-moods", userId, year]) ?? [];
    add([...health, ...moods], () => healthSection(health, moods, settings.mood_options ?? []));

    add(cached<MovieYearRow[]>(["year-media", userId, year]), mediaSection);
    add(cached<StreakYearRow[]>(["year-progress", userId]), (rows) => progressSection(rows, year, today));
    // Klucz zliczeń zawiera listę modułów, więc szukamy pasującego wpisu w pamięci zapytań.
    const countsEntry = queryClient
      .getQueriesData<YearCount[]>({ queryKey: ["year-counts", userId, year] })
      .find(([, data]) => Array.isArray(data) && data.length > 0);
    add(countsEntry?.[1], modulesSection);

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
