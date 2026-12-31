// hooks/db/useHealthData.ts
//
// Dane o zdrowiu (Skróty iOS i wpisy ręczne): dzień (kroki), treningi, rejestr tętna, fazy snu. Zapytania tylko przy
// aktualnej zgodzie; klucze zaczynają się od „health-” – lib/queryPersister nie zapisuje ich w przeglądarce.

import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { HEALTH_QUERY_MAX_PAGES, HEALTH_QUERY_PAGE_SIZE } from "@/config/limits";
import { useAuth } from "@/providers/AuthProvider";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { withoutDeleted } from "@/lib/pendingDeletes";
import { useHealthConsent } from "@/hooks/useHealthConsent";
import { dayBounds } from "@/lib/health/time";
import { SLEEP_FETCH_MARGIN_MS } from "@/lib/health/sleepSessions";
import type { HeartRateRecord, SleepSegment } from "@/lib/health/summary";
import type { ManualWorkoutRow } from "@/lib/health/manualWorkout";

export interface HealthDailyRow {
  date: string;
  steps: number | null;
}

export interface HealthWorkoutRow {
  id: string;
  activity: string;
  started_at: string;
  duration_minutes: number | null;
  distance_km: number | null;
  energy_kcal: number | null;
  heart_rate_avg: number | null;
  source: string;
}

const DAILY_COLUMNS = "date, steps";
const WORKOUT_COLUMNS = "id, activity, started_at, duration_minutes, distance_km, energy_kcal, heart_rate_avg, source";

type Page = PromiseLike<{ data: unknown; error: unknown }>;

/** Wszystkie wiersze zapytania stronami (baza zwraca zwykle najwyżej 1000 wierszy na żądanie). */
async function fetchAllPages<T>(load: (from: number, to: number) => Page): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < HEALTH_QUERY_MAX_PAGES; page++) {
    const from = page * HEALTH_QUERY_PAGE_SIZE;
    const { data, error } = await load(from, from + HEALTH_QUERY_PAGE_SIZE - 1);
    if (error) throw error;
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < HEALTH_QUERY_PAGE_SIZE) break;
  }
  return rows;
}

export function useHealthDays(from: string, to: string) {
  const { user, supabase } = useAuth();
  const { hasConsent } = useHealthConsent();
  return useQuery({
    queryKey: ["health-daily", user?.id ?? null, from, to],
    enabled: Boolean(user && hasConsent),
    queryFn: async (): Promise<HealthDailyRow[]> => {
      const { data, error } = await supabase
        .from("health_daily")
        .select(DAILY_COLUMNS)
        .gte("date", from)
        .lte("date", to)
        .order("date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as HealthDailyRow[];
    },
  });
}

export function useHealthWorkouts(sinceIso: string) {
  const { user, supabase } = useAuth();
  const { hasConsent } = useHealthConsent();
  return useQuery({
    queryKey: ["health-workouts", user?.id ?? null, sinceIso],
    enabled: Boolean(user && hasConsent),
    queryFn: async (): Promise<HealthWorkoutRow[]> => {
      const { data, error } = await supabase
        .from("health_workouts")
        .select(WORKOUT_COLUMNS)
        .gte("started_at", sinceIso)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return withoutDeleted((data ?? []) as unknown as HealthWorkoutRow[]);
    },
  });
}

/** Pomiary tętna z doby (Europe/Warsaw), od najnowszego. */
export function useHeartRateDay(date: string) {
  const { user, supabase } = useAuth();
  const { hasConsent } = useHealthConsent();
  const bounds = useMemo(() => dayBounds(date), [date]);
  return useQuery({
    queryKey: ["health-heart-rate", user?.id ?? null, date],
    enabled: Boolean(user && hasConsent && bounds),
    queryFn: async (): Promise<HeartRateRecord[]> => {
      if (!bounds) return [];
      return fetchAllPages<HeartRateRecord>((from, to) =>
        supabase
          .from("health_heart_rate")
          .select("recorded_at, bpm")
          .gte("recorded_at", bounds.from)
          .lt("recorded_at", bounds.to)
          .order("recorded_at", { ascending: false })
          .range(from, to)
      );
    },
  });
}

/**
 * Odcinki snu wokół wybranego dnia (z zapasem, bo sen kończący się tego dnia mógł zacząć się wcześniej). Podział na sny
 * i wybór snów z danego dnia robi lib/health/sleepSessions.ts.
 */
export function useSleepNight(date: string) {
  const { user, supabase } = useAuth();
  const { hasConsent } = useHealthConsent();
  const bounds = useMemo(() => dayBounds(date), [date]);
  return useQuery({
    queryKey: ["health-sleep", user?.id ?? null, date],
    enabled: Boolean(user && hasConsent && bounds),
    queryFn: async (): Promise<SleepSegment[]> => {
      if (!bounds) return [];
      const from = new Date(Date.parse(bounds.from) - SLEEP_FETCH_MARGIN_MS).toISOString();
      const to = new Date(Date.parse(bounds.to) + SLEEP_FETCH_MARGIN_MS).toISOString();
      return fetchAllPages<SleepSegment>((start, end) =>
        supabase
          .from("health_sleep_segments")
          .select("stage, started_at, ended_at")
          .gte("ended_at", from)
          .lt("started_at", to)
          .order("started_at", { ascending: true })
          .range(start, end)
      );
    },
  });
}

/** Dodawanie i usuwanie treningów (RLS: własne wiersze; dodawanie tylko z ręcznym źródłem i przy zgodzie). */
export function useWorkoutMutations() {
  const { user, supabase } = useAuth();
  const queryClient = useQueryClient();
  const deleteWithUndo = useUndoableDelete();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["health-workouts"] });

  const add = useMutation({
    mutationFn: async (row: ManualWorkoutRow) => {
      if (!user) throw new Error("Brak sesji.");
      const { error } = await supabase.from("health_workouts").insert({ ...row, user_id: user.id });
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  /** Pyta, chowa trening i usuwa go z bazy po oknie na „Cofnij”. */
  const removeWorkout = useCallback(
    (workout: HealthWorkoutRow): Promise<boolean> => {
      const filter = { queryKey: ["health-workouts"] };
      let before: [QueryKey, HealthWorkoutRow[] | undefined][] = [];
      return deleteWithUndo({
        key: workout.id,
        question: `Usunąć trening „${workout.activity}”?`,
        done: "Usunięto trening",
        failed: "Nie udało się usunąć treningu.",
        hide: () => {
          before = queryClient.getQueriesData<HealthWorkoutRow[]>(filter);
          queryClient.setQueriesData<HealthWorkoutRow[]>(filter, (rows) => rows?.filter((r) => r.id !== workout.id));
        },
        restore: () => before.forEach(([key, rows]) => queryClient.setQueryData(key, rows)),
        job: { kind: "row", table: "health_workouts", match: { id: workout.id, user_id: user?.id ?? "" } },
      });
    },
    [user?.id, queryClient, deleteWithUndo]
  );
  return { addWorkout: add.mutateAsync, removeWorkout, saving: add.isPending };
}
