// hooks/db/useYearExtras.ts
//
// Dane jednego roku dla sekcji podsumowania dołożonych obok zadań i finansów: pisma, kalendarz,
// zdrowie, nastrój, filmy i postępy. Każde zapytanie rusza tylko wtedy, gdy moduł jest włączony
// (a przy zdrowiu i nastroju – gdy jest też zgoda), i pobiera wyłącznie kolumny potrzebne do liczb.

import { useAuth } from "@/providers/AuthProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { ownedOrSharedFilter } from "@/lib/postgrestFilters";
import type { LetterYearRow } from "@/lib/yearSummary/letters";
import type { EventYearRow } from "@/lib/yearSummary/events";
import type { HealthDayRow, MoodYearRow } from "@/lib/yearSummary/health";
import type { MovieYearRow } from "@/lib/yearSummary/media";
import type { StreakYearRow } from "@/lib/yearSummary/progress";

const NO_LETTERS: LetterYearRow[] = [];
const NO_EVENTS: EventYearRow[] = [];
const NO_HEALTH: HealthDayRow[] = [];
const NO_MOODS: MoodYearRow[] = [];
const NO_MOVIES: MovieYearRow[] = [];
const NO_STREAKS: StreakYearRow[] = [];

export interface YearExtrasModules {
  letters: boolean;
  events: boolean;
  health: boolean;
  moods: boolean;
  media: boolean;
  progress: boolean;
}

export function useYearExtras({ year, ...modules }: { year: number } & YearExtrasModules) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const signedIn = Boolean(userId);

  const letters = useQueryState<LetterYearRow[]>({
    queryKey: ["year-letters", userId ?? null, year],
    enabled: modules.letters && signedIn,
    initial: NO_LETTERS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("letters")
        .select("issue_date, sent_date, response_date, response_received_date, category, category_other, case_id")
        .eq("user_id", userId as string)
        .gte("issue_date", from)
        .lte("issue_date", to)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as LetterYearRow[];
    },
  });

  const events = useQueryState<EventYearRow[]>({
    queryKey: ["year-events", userId ?? null, year],
    enabled: modules.events && signedIn,
    initial: NO_EVENTS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("events")
        .select("start_time, category")
        .or(ownedOrSharedFilter("user_id", "shared_with_id", userId as string))
        .gte("start_time", `${from}T00:00:00`)
        .lte("start_time", `${to}T23:59:59`)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as EventYearRow[];
    },
  });

  const health = useQueryState<HealthDayRow[]>({
    queryKey: ["year-health", userId ?? null, year],
    enabled: modules.health && signedIn,
    initial: NO_HEALTH,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("health_daily")
        .select("date, steps, sleep_minutes")
        .eq("user_id", userId as string)
        .gte("date", from)
        .lte("date", to)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as HealthDayRow[];
    },
  });

  const moods = useQueryState<MoodYearRow[]>({
    queryKey: ["year-moods", userId ?? null, year],
    enabled: modules.moods && signedIn,
    initial: NO_MOODS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("mood_entries")
        .select("date, mood_id")
        .eq("user_id", userId as string)
        .gte("date", from)
        .lte("date", to)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as MoodYearRow[];
    },
  });

  const media = useQueryState<MovieYearRow[]>({
    queryKey: ["year-media", userId ?? null, year],
    enabled: modules.media && signedIn,
    initial: NO_MOVIES,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("movies")
        .select("title, genre, media_type, watched, updated_at")
        .eq("user_id", userId as string)
        .eq("watched", true)
        .gte("updated_at", `${from}T00:00:00`)
        .lte("updated_at", `${to}T23:59:59`)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as MovieYearRow[];
    },
  });

  // Serie nie mają daty zakończenia, więc filtr roku nic by nie dał – liczby wylicza lib/yearSummary/progress.ts.
  const progress = useQueryState<StreakYearRow[]>({
    queryKey: ["year-progress", userId ?? null],
    enabled: modules.progress && signedIn,
    initial: NO_STREAKS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("streaks")
        .select("name, start_date, icon")
        .eq("user_id", userId as string)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as StreakYearRow[];
    },
  });

  return {
    letters: letters.data,
    events: events.data,
    health: health.data,
    moods: moods.data,
    media: media.data,
    progress: progress.data,
    fetching:
      letters.fetching || events.fetching || health.fetching || moods.fetching || media.fetching || progress.fetching,
  };
}
