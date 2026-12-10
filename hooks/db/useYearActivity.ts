// hooks/db/useYearActivity.ts
//
// Wpisy z jednego roku dla sekcji podsumowania: zadania, nawyki, czas pracy i posiłki.
// Każde zapytanie uruchamia się tylko dla modułu włączonego u użytkownika i pobiera wyłącznie kolumny
// potrzebne do liczb – rok wpisów dziennych to kilkaset wierszy, więc całe rekordy byłyby marnotrawstwem.

import { useAuth } from "@/providers/AuthProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { ownedOrSharedFilter } from "@/lib/postgrestFilters";
import type { HabitRow, MealRow, TaskRow, WorkRow } from "@/lib/yearSummary/activity";

const NO_TASKS: TaskRow[] = [];
const NO_HABITS: HabitRow[] = [];
const NO_WORK: WorkRow[] = [];
const NO_MEALS: MealRow[] = [];

interface Options {
  year: number;
  tasks: boolean;
  habits: boolean;
  work: boolean;
  meals: boolean;
}

export function useYearActivity({ year, tasks, habits, work, meals }: Options) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  const tasksQuery = useQueryState<TaskRow[]>({
    queryKey: ["year-tasks", userId ?? null, year],
    enabled: tasks && Boolean(userId),
    initial: NO_TASKS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("tasks")
        .select("due_date, status, category")
        .or(ownedOrSharedFilter("user_id", "for_user_id", userId as string))
        .gte("due_date", from)
        .lte("due_date", to)
        .abortSignal(signal);
      if (error) throw error;
      return ((data ?? []) as unknown as Array<{ due_date: string; status: string; category: string | null }>).map(
        (r) => ({ date: r.due_date, status: r.status, category: r.category })
      );
    },
  });

  const habitsQuery = useQueryState<HabitRow[]>({
    queryKey: ["year-habits", userId ?? null, year],
    enabled: habits && Boolean(userId),
    initial: NO_HABITS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("daily_habits")
        .select("date, habits_done, water_amount, pills, bath, workout, friends, work, housework, plants, duolingo")
        .eq("user_id", userId as string)
        .gte("date", from)
        .lte("date", to)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as HabitRow[];
    },
  });

  const workQuery = useQueryState<WorkRow[]>({
    queryKey: ["year-work", userId ?? null, year],
    enabled: work && Boolean(userId),
    initial: NO_WORK,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("work_logs")
        .select("start_time, end_time")
        .eq("user_id", userId as string)
        .gte("start_time", `${from}T00:00:00`)
        .lte("start_time", `${to}T23:59:59`)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as WorkRow[];
    },
  });

  const mealsQuery = useQueryState<MealRow[]>({
    queryKey: ["year-meals", userId ?? null, year],
    enabled: meals && Boolean(userId),
    initial: NO_MEALS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("meals")
        .select("date, slot, name")
        .eq("user_id", userId as string)
        .gte("date", from)
        .lte("date", to)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as MealRow[];
    },
  });

  return {
    tasks: tasksQuery.data,
    habits: habitsQuery.data,
    work: workQuery.data,
    meals: mealsQuery.data,
    fetching: tasksQuery.fetching || habitsQuery.fetching || workQuery.fetching || mealsQuery.fetching,
  };
}
