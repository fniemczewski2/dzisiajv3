// hooks/useEveningChecklist.ts
//
// Lista kontrolna wieczornego briefingu: czy dzisiejszy dzień jest uzupełniony w każdym włączonym module.
// Jedno zapytanie na moduł, wyłącznie liczniki (head: true) i tylko wtedy, gdy karta jest widoczna –
// wieczorny briefing nie ma pobierać całych list, skoro potrzebuje odpowiedzi „jest / nie ma”.

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { useEnabledModules } from "@/hooks/useEnabledModules";
import { briefChecklist, isChecklistItemOn, type ChecklistItem } from "@/lib/dailyBrief";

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
  habits: boolean;
  water: boolean;
  /** Czy dziś powstał wpis automatyczny w czasie pracy – tylko wtedy pytamy o uzupełnienie. */
  workAuto: boolean;
  /** Wpis automatyczny jest domknięty: ma godzinę końca i własny opis. */
  workDone: boolean;
  /** Pisma, którym termin odpowiedzi wypadał dziś. */
  lettersDue: number;
  /** Z tych pism – te, na które odpowiedź już wpłynęła. */
  lettersAnswered: number;
}

const EMPTY: DayFlags = {
  meals: false,
  mood: false,
  spending: false,
  habits: false,
  water: false,
  workAuto: false,
  workDone: false,
  lettersDue: 0,
  lettersAnswered: 0,
};

/** Opis nadawany przez /api/worklogs/auto – po nim poznajemy wpis, który czeka na uzupełnienie. */
const AUTO_WORKLOG_DESCRIPTION = "Wpis automatyczny";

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

      const [meals, mood, spending, work, habits, letters] = await Promise.all([
        countOn("meals", "date"),
        countOn("mood_entries", "date"),
        countOn("transactions", "date"),
        supabase
          .from("work_logs")
          .select("description, end_time")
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
        supabase
          .from("letters")
          .select("response_received_date")
          .eq("user_id", uid)
          .eq("response_date", today)
          .abortSignal(signal),
      ]);

      const first = [meals, mood, spending, work, habits, letters].find((r) => r.error);
      if (first?.error) throw first.error;

      const logs = (work.data ?? []) as { description: string | null; end_time: string | null }[];
      const autoLogs = logs.filter((l) => (l.description ?? "").trim() === AUTO_WORKLOG_DESCRIPTION);
      const dueLetters = (letters.data ?? []) as { response_received_date: string | null }[];

      return {
        meals: (meals.count ?? 0) > 0,
        mood: (mood.count ?? 0) > 0,
        spending: (spending.count ?? 0) > 0,
        habits: (habits.data?.habits_done ?? []).length > 0,
        water: (habits.data?.water_amount ?? 0) > 0,
        workAuto: autoLogs.length > 0,
        // Wpis automatyczny powstaje z samą godziną startu – uzupełnienie to domknięcie go godziną końca.
        workDone: autoLogs.every((l) => l.end_time !== null),
        lettersDue: dueLetters.length,
        lettersAnswered: dueLetters.filter((l) => l.response_received_date !== null).length,
      };
    },
  });

  const day = query.data ?? EMPTY;
  const off = settings.brief_checklist_off ?? [];
  // Pozycja trafia na listę, gdy moduł jest włączony i gdy użytkownik nie wyłączył jej w Ustawieniach.
  const wanted = (key: Parameters<typeof isChecklistItemOn>[0], moduleOn: boolean) =>
    moduleOn && isChecklistItemOn(key, off);

  const items = briefChecklist([
    { key: "tasks", label: "Zadania na dziś", href: "/tasks", enabled: wanted("tasks", true), done: tasksLeft === 0 },
    { key: "meals", label: "Posiłki", href: "/meals", enabled: wanted("meals", isEnabled("/meals")), done: day.meals },
    {
      key: "water",
      label: "Woda",
      href: "/",
      enabled: wanted("water", settings.show_water_tracker !== false),
      done: day.water,
    },
    {
      key: "habits",
      label: "Nawyki",
      href: "/",
      enabled: wanted("habits", settings.show_habits !== false),
      done: day.habits,
    },
    {
      key: "mood",
      label: "Nastrój",
      href: "/health",
      enabled: wanted("mood", settings.show_mood_tracker === true && Boolean(settings.mood_consent_at)),
      done: day.mood,
    },
    {
      key: "spending",
      label: "Wydatki",
      href: "/bills",
      enabled: wanted("spending", settings.show_budget_items !== false && isEnabled("/bills")),
      done: day.spending,
    },
    {
      key: "bills",
      label: "Rachunki do zapłaty",
      href: "/bills",
      enabled: wanted("bills", isEnabled("/bills")),
      done: billsLeft === 0,
    },
    {
      key: "work",
      label: "Czas pracy",
      href: "/worklogs",
      // Pytamy tylko wtedy, gdy dziś powstał wpis automatyczny – ręczny wpis nie wymaga przypominania.
      enabled: wanted("work", isEnabled("/worklogs") && day.workAuto),
      done: day.workDone,
    },
    {
      key: "people",
      label: "Kontakty",
      href: "/people",
      enabled: wanted("people", isEnabled("/people")),
      done: peopleToContact === 0,
    },
    {
      key: "letters",
      label: "Pisma z terminem",
      href: "/notes/letters",
      // Pozycja pojawia się tylko w dniu, w którym wypadał termin odpowiedzi.
      enabled: wanted("letters", isEnabled("/notes/letters") && day.lettersDue > 0),
      done: day.lettersAnswered === day.lettersDue,
    },
    {
      key: "mail",
      label: "Poczta",
      href: "/mail",
      enabled: wanted("mail", isEnabled("/mail")),
      done: settings.mail_checked_on === today,
    },
  ]);

  return { items, loading: query.isLoading };
}
