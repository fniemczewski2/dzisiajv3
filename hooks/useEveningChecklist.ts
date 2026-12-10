// hooks/useEveningChecklist.ts
//
// Lista kontrolna wieczornego briefingu: czy dzisiejszy dzień jest uzupełniony w każdym włączonym module.
// Jedno zapytanie na moduł, wyłącznie liczniki (head: true) i tylko wtedy, gdy karta jest widoczna –
// wieczorny briefing nie ma pobierać całych list, skoro potrzebuje odpowiedzi „jest / nie ma”.

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { useEnabledModules } from "@/hooks/useEnabledModules";
import { briefChecklist, type ChecklistItem } from "@/lib/dailyBrief";

interface Source {
  today: string;
  /** Karta jest widoczna – bez tego nie pobieramy niczego. */
  enabled: boolean;
  /** Pozycje liczone w komponencie z danych, które i tak już ma. */
  tasksLeft: number;
  billsLeft: number;
  peopleToContact: number;
}

interface DayFlags {
  meals: boolean;
  mood: boolean;
  spending: boolean;
  work: boolean;
  habits: boolean;
  water: boolean;
}

const EMPTY: DayFlags = { meals: false, mood: false, spending: false, work: false, habits: false, water: false };

export function useEveningChecklist(source: Source): { items: ChecklistItem[]; loading: boolean } {
  const { supabase, user } = useAuth();
  const { settings } = useSettings();
  const { isEnabled } = useEnabledModules();
  const userId = user?.id;
  const { today, enabled, tasksLeft, billsLeft, peopleToContact } = source;

  const query = useQuery({
    queryKey: ["brief-checklist", userId ?? null, today],
    enabled: enabled && Boolean(userId),
    queryFn: async ({ signal }): Promise<DayFlags> => {
      const uid = userId as string;
      const countOn = (table: string, column: string) =>
        supabase
          .from(table)
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid)
          .eq(column, today)
          .abortSignal(signal);

      const [meals, mood, spending, work, habits] = await Promise.all([
        countOn("meals", "date"),
        countOn("mood_entries", "date"),
        countOn("transactions", "date"),
        supabase
          .from("work_logs")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid)
          .gte("start_time", `${today}T00:00:00`)
          .lte("start_time", `${today}T23:59:59`)
          .abortSignal(signal),
        supabase
          .from("daily_habits")
          .select("habits_done, water_amount")
          .eq("user_id", uid)
          .eq("date", today)
          .abortSignal(signal)
          .maybeSingle<{ habits_done: string[] | null; water_amount: number | null }>(),
      ]);

      const first = [meals, mood, spending, work, habits].find((r) => r.error);
      if (first?.error) throw first.error;

      return {
        meals: (meals.count ?? 0) > 0,
        mood: (mood.count ?? 0) > 0,
        spending: (spending.count ?? 0) > 0,
        work: (work.count ?? 0) > 0,
        habits: (habits.data?.habits_done ?? []).length > 0,
        water: (habits.data?.water_amount ?? 0) > 0,
      };
    },
  });

  const day = query.data ?? EMPTY;
  const items = briefChecklist([
    { key: "tasks", label: "Zadania na dziś", href: "/tasks", enabled: true, done: tasksLeft === 0 },
    { key: "meals", label: "Posiłki", href: "/meals", enabled: isEnabled("/meals"), done: day.meals },
    {
      key: "water",
      label: "Woda",
      href: "/",
      enabled: settings.show_water_tracker !== false,
      done: day.water,
    },
    { key: "habits", label: "Nawyki", href: "/", enabled: settings.show_habits !== false, done: day.habits },
    {
      key: "mood",
      label: "Nastrój",
      href: "/health",
      enabled: settings.show_mood_tracker === true && Boolean(settings.mood_consent_at),
      done: day.mood,
    },
    {
      key: "spending",
      label: "Wydatki",
      href: "/bills",
      enabled: settings.show_budget_items !== false && isEnabled("/bills"),
      done: day.spending,
    },
    { key: "bills", label: "Rachunki do zapłaty", href: "/bills", enabled: isEnabled("/bills"), done: billsLeft === 0 },
    { key: "work", label: "Czas pracy", href: "/worklogs", enabled: isEnabled("/worklogs"), done: day.work },
    { key: "people", label: "Kontakty", href: "/people", enabled: isEnabled("/people"), done: peopleToContact === 0 },
  ]);

  return { items, loading: query.isLoading };
}
