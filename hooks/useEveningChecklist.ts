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
  /** null – dane rachunków się odświeżają; pozycja pojawi się, gdy będą pewne. */
  billsLeft: number | null;
  peopleToContact: number;
  /** Czy przy którejś osobie odnotowano dziś kontakt. */
  contactedToday: boolean;
}

interface DayFlags {
  mood: boolean;
  spending: boolean;
  habits: boolean;
  water: boolean;
  /** Czy dziś powstał wpis automatyczny w czasie pracy – tylko wtedy pytamy o uzupełnienie. */
  workAuto: boolean;
  /** Każdy wpis automatyczny ma godzinę końca i opis wpisany przez użytkownika. */
  workDone: boolean;
  /** Pisma, którym termin odpowiedzi wypadał dziś. */
  lettersDue: number;
  /** Z tych pism – te, na które odpowiedź już wpłynęła. */
  lettersAnswered: number;
}

const EMPTY: DayFlags = {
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
/** Postgres: brak kolumny – baza sprzed supabase/sql/2026-12-30_work_logs_auto_created.sql. */
const UNDEFINED_COLUMN = "42703";

interface WorkLogRow {
  description: string | null;
  end_time: string | null;
  auto_created?: boolean | null;
}

export function useEveningChecklist(source: Source): { items: ChecklistItem[]; loading: boolean } {
  const { supabase, user } = useAuth();
  const { settings } = useSettings();
  const { isEnabled } = useEnabledModules();
  const userId = user?.id;
  const { today, enabled, tasksLeft, billsLeft, peopleToContact, contactedToday } = source;

  const query = useQuery({
    queryKey: ["brief-checklist", userId ?? null, today],
    enabled: enabled && Boolean(userId),
    // Powrót na plan dnia po uzupełnieniu wpisu ma od razu pokazać aktualny stan.
    refetchOnMount: "always",
    queryFn: async ({ signal }): Promise<DayFlags> => {
      const uid = userId as string;
      const countOn = (table: string, column: string) =>
        supabase
          .from(table)
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid)
          .eq(column, today)
          .abortSignal(signal);

      const workOn = (columns: string) =>
        supabase
          .from("work_logs")
          .select(columns)
          .eq("user_id", uid)
          .gte("start_time", `${today}T00:00:00`)
          .lte("start_time", `${today}T23:59:59`)
          .abortSignal(signal);
      // Flaga `auto_created` zostaje po zmianie opisu; bez niej wpis rozpoznajemy po opisie domyślnym.
      const workLogs = async () => {
        const result = await workOn("description, end_time, auto_created");
        return result.error?.code === UNDEFINED_COLUMN ? workOn("description, end_time") : result;
      };

      const [mood, spending, work, habits, letters] = await Promise.all([
        countOn("mood_entries", "date"),
        countOn("transactions", "date"),
        workLogs(),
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

      const first = [mood, spending, work, habits, letters].find((r) => r.error);
      if (first?.error) throw first.error;

      const logs = (work.data ?? []) as unknown as WorkLogRow[];
      const hasOwnDescription = (l: WorkLogRow) => {
        const text = (l.description ?? "").trim();
        return text !== "" && text !== AUTO_WORKLOG_DESCRIPTION;
      };
      const autoLogs = logs.filter(
        (l) => l.auto_created === true || (l.description ?? "").trim() === AUTO_WORKLOG_DESCRIPTION
      );
      const dueLetters = (letters.data ?? []) as { response_received_date: string | null }[];

      return {
        mood: (mood.count ?? 0) > 0,
        spending: (spending.count ?? 0) > 0,
        habits: (habits.data?.habits_done ?? []).length > 0,
        water: (habits.data?.water_amount ?? 0) > 0,
        workAuto: autoLogs.length > 0,
        // Wpis automatyczny powstaje z samą godziną startu i opisem domyślnym – uzupełnienie to oba pola.
        workDone: autoLogs.every((l) => l.end_time !== null && hasOwnDescription(l)),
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
      enabled: wanted("bills", isEnabled("/bills") && billsLeft !== null),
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
      // Jeden kontakt odnotowany dziś wystarcza, nawet gdy inne osoby są zaległe.
      done: contactedToday || peopleToContact === 0,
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
