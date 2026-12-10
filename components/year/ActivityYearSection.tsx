// components/year/ActivityYearSection.tsx
//
// Sekcje podsumowania roku oparte na wpisach dziennych: zadania, nawyki, czas pracy i posiłki.
// Jeden komponent zamiast czterech, bo wszystkie mają ten sam układ: kafle z liczbami, lista udziałów
// i wykres miesięczny. Sekcja modułu wyłączonego albo roku bez wpisów nie jest rysowana.

import React from "react";
import { ChefHat, Clock, ListTodo, Repeat } from "lucide-react";
import { useYearActivity } from "@/hooks/db/useYearActivity";
import { useSettings } from "@/hooks/db/useSettings";
import { LEGACY_HABITS, resolveHabits } from "@/lib/habits";
import {
  summarizeHabits,
  summarizeMeals,
  summarizeTasks,
  summarizeWork,
  type DatedRow,
} from "@/lib/yearSummary/activity";
import { yearChange } from "@/lib/yearSummary/trains";
import { MEAL_SLOT_LABELS, type MealSlot } from "@/types/meals";
import { Change, MonthChart, ShareList, StatTile } from "./YearParts";
import { SkeletonList } from "@/components/ui/Skeleton";

const count = (value: number) => value.toLocaleString("pl-PL");
const hours = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} h`;
const litres = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} l`;

/** Wykres miesięczny z porównaniem do roku poprzedniego, gdy tamten rok ma jakiekolwiek wpisy. */
function Months({
  label,
  now,
  before,
  format,
}: Readonly<{ label: string; now: number[]; before: number[] | null; format: (v: number) => string }>) {
  const hasPrevious = Boolean(before && before.some((v) => v > 0));
  return (
    <MonthChart
      label={label}
      format={format}
      bars={now.map((value, month) => ({ month, value, previous: hasPrevious ? (before as number[])[month] : null }))}
    />
  );
}

function Tile({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="rounded-xl border border-line bg-surface p-3">{children}</div>;
}

/** Które sekcje wolno pokazać – decyduje strona (pages/year.tsx), żeby reguła była w jednym miejscu. */
export interface ActivityModules {
  tasks: boolean;
  habits: boolean;
  work: boolean;
  meals: boolean;
}

export default function ActivityYearSection({ year, modules }: Readonly<{ year: number; modules: ActivityModules }>) {
  const wanted = modules;
  const { settings } = useSettings();
  const now = useYearActivity({ year, ...wanted });
  const before = useYearActivity({ year: year - 1, ...wanted });

  if (now.fetching) return <SkeletonList count={3} variant="row" />;

  const tasks = summarizeTasks(now.tasks);
  const tasksBefore = summarizeTasks(before.tasks);
  const habits = summarizeHabits(now.habits);
  const habitsBefore = summarizeHabits(before.habits);
  const work = summarizeWork(now.work);
  const workBefore = summarizeWork(before.work);
  const meals = summarizeMeals(now.meals);
  const mealsBefore = summarizeMeals(before.meals);

  // Nazwy z bieżącej listy nawyków; dla usuniętych – dawna nazwa domyślna albo kolejny numer.
  const habitLabels = new Map([...LEGACY_HABITS, ...resolveHabits(settings)].map((h) => [h.id, h.label]));
  let removed = 0;
  const habitRows = habits.byHabit.slice(0, 8).map((h) => ({
    name: habitLabels.get(h.id) ?? `Usunięty nawyk ${++removed}`,
    value: `${h.count}×`,
    share: (h.count / Math.max(1, habits.checks)) * 100,
  }));

  const monthLabel = (what: string) => `${what} w miesiącach ${year}`;
  const emptyDays = (rows: readonly DatedRow[]) => rows.length === 0;

  return (
    <>
      {wanted.tasks && tasks.created > 0 && (
        <section className="space-y-4">
          <h2 className="section-title flex items-center gap-2">
            <ListTodo className="h-5 w-5 text-primary" aria-hidden="true" />
            Zadania {year}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="Założone" value={count(tasks.created)}>
              {tasksBefore.created > 0 && <Change percent={yearChange(tasks.created, tasksBefore.created)} />}
            </StatTile>
            <StatTile label="Wykonane" value={count(tasks.done)}>
              {tasksBefore.done > 0 && <Change percent={yearChange(tasks.done, tasksBefore.done)} />}
            </StatTile>
            <StatTile
              label="Skuteczność"
              value={tasks.completion === null ? "brak danych" : `${Math.round(tasks.completion)}%`}
            >
              {tasks.completion !== null && tasksBefore.completion !== null && (
                <Change percent={tasks.completion - tasksBefore.completion} />
              )}
            </StatTile>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Kategorie</h3>
              <ShareList
                emptyText="Brak zadań."
                rows={tasks.byCategory.slice(0, 8).map((c) => ({
                  name: c.name,
                  value: `${c.count}×`,
                  share: (c.count / tasks.created) * 100,
                }))}
              />
            </Tile>
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Terminy w miesiącach</h3>
              <Months
                label={monthLabel("Zadania")}
                now={tasks.byMonth}
                before={tasksBefore.byMonth}
                format={(v) => `${v} zadań`}
              />
            </Tile>
          </div>
        </section>
      )}

      {wanted.habits && !emptyDays(now.habits) && habits.days > 0 && (
        <section className="space-y-4">
          <h2 className="section-title flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary" aria-hidden="true" />
            Nawyki {year}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Dni z nawykiem" value={count(habits.days)}>
              {habitsBefore.days > 0 && <Change percent={yearChange(habits.days, habitsBefore.days)} />}
            </StatTile>
            <StatTile label="Odhaczenia" value={count(habits.checks)} />
            <StatTile label="Najdłuższa seria" value={`${count(habits.longestStreak)} dni`} />
            <StatTile label="Wypita woda" value={litres(habits.water)}>
              {habitsBefore.water > 0 && <Change percent={yearChange(habits.water, habitsBefore.water)} />}
            </StatTile>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Najczęstsze nawyki</h3>
              <ShareList emptyText="Brak odhaczeń." rows={habitRows} />
            </Tile>
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Dni z nawykiem w miesiącach</h3>
              <Months
                label={monthLabel("Dni z nawykiem")}
                now={habits.byMonth}
                before={habitsBefore.byMonth}
                format={(v) => `${v} dni`}
              />
            </Tile>
          </div>
        </section>
      )}

      {wanted.work && work.days > 0 && (
        <section className="space-y-4">
          <h2 className="section-title flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" aria-hidden="true" />
            Czas pracy {year}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Godziny" value={hours(work.hours)}>
              {workBefore.hours > 0 && <Change percent={yearChange(work.hours, workBefore.hours)} />}
            </StatTile>
            <StatTile label="Dni pracy" value={count(work.days)} />
            <StatTile label="Średnio dziennie" value={hours(work.days === 0 ? 0 : work.hours / work.days)} />
            <StatTile label="Najdłuższy dzień" value={hours(work.longestDay)} />
          </div>
          <Tile>
            <h3 className="mb-2 text-sm font-semibold text-text">Godziny w miesiącach</h3>
            <Months
              label={monthLabel("Godziny pracy")}
              now={work.hoursByMonth}
              before={workBefore.hoursByMonth}
              format={hours}
            />
          </Tile>
        </section>
      )}

      {wanted.meals && meals.meals > 0 && (
        <section className="space-y-4">
          <h2 className="section-title flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" aria-hidden="true" />
            Posiłki {year}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="Zapisane posiłki" value={count(meals.meals)}>
              {mealsBefore.meals > 0 && <Change percent={yearChange(meals.meals, mealsBefore.meals)} />}
            </StatTile>
            <StatTile label="Dni z zapisem" value={count(meals.days)} />
            <StatTile
              label="Średnio dziennie"
              value={(meals.days === 0 ? 0 : meals.meals / meals.days).toLocaleString("pl-PL", {
                maximumFractionDigits: 1,
              })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Pory posiłków</h3>
              <ShareList
                emptyText="Brak posiłków."
                rows={meals.bySlot.map((s) => ({
                  name: MEAL_SLOT_LABELS[s.name as MealSlot] ?? s.name,
                  value: `${s.count}×`,
                  share: (s.count / meals.meals) * 100,
                }))}
              />
            </Tile>
            <Tile>
              <h3 className="mb-2 text-sm font-semibold text-text">Najczęstsze dania</h3>
              <ShareList
                emptyText="Brak nazw dań."
                rows={meals.topDishes.map((d) => ({
                  name: d.name,
                  value: `${d.count}×`,
                  share: (d.count / meals.meals) * 100,
                }))}
              />
            </Tile>
          </div>
        </section>
      )}
    </>
  );
}
