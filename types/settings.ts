// types/settings.ts
//
// Ustawienia użytkownika (tabela settings): kolumny w lib/db/columns.ts, wartości domyślne w config/defaults.ts.

import type { DashboardWidgetId } from "@/config/widgets";
import type { FavoriteStop } from "@/shared/stopGrouping";
import { MoodOption } from "./moods";
import type { HabitDef } from "./habits";
import type { CustomFeed } from "@/config/rssSources";
import type { ReportTemplateSet } from "./reports";

export interface Settings {
  sort_order: string;
  show_completed: boolean;
  show_habits: boolean;
  show_water_tracker: boolean;
  show_budget_items: boolean;
  show_notifications: boolean;
  show_mood_tracker: boolean;

  users: string[];
  favorite_stops: FavoriteStop[];

  sort_notes: string;
  sort_shopping: string;
  sort_movies: string;
  sort_recipes: string;

  notif_morning_brief: boolean;
  notif_tasks: boolean;
  notif_events: boolean;
  notif_water: boolean;
  notif_habits: boolean;
  notif_evening: boolean;
  notif_birthdays: boolean;
  notif_contact: boolean;
  notif_day_schema?: boolean;
  notif_reminders?: boolean;
  notif_letters?: boolean;
  notif_polls?: boolean;
  notif_love?: boolean;

  mood_options?: MoodOption[];
  /** Data wyraźnej zgody na zapis nastroju (art. 9 RODO); null = brak zgody. */
  mood_consent_at?: string | null;
  /** Wersja treści zgody (config/defaults.ts, MOOD_CONSENT_VERSION). */
  mood_consent_version?: string | null;
  /** Zgoda na dane o zdrowiu ze Skrótów iOS (art. 9 RODO); null = brak zgody. */
  health_consent_at?: string | null;
  /** Wersja treści zgody (config/defaults.ts, HEALTH_CONSENT_VERSION). */
  health_consent_version?: string | null;
  /** Własne kategorie zadań; null = kategorie domyślne. */
  task_categories?: string[] | null;
  /** Kolory kategorii: nazwa kategorii → kolor z palety (CATEGORY_PALETTE). */
  category_colors?: Record<string, string> | null;
  /** Wyłączone moduły (ścieżki z config/modules.ts). */
  disabled_modules?: string[] | null;
  /** Własne nawyki (max 8). null = domyślne nawyki z przełączników habit_*. */
  custom_habits?: HabitDef[] | null;
  /** Wybrane źródła wiadomości (id z config/rssSources + własne „c_…”). null = domyślne. */
  rss_sources?: string[] | null;
  /** Własne kanały RSS (max 15). */
  rss_custom?: CustomFeed[] | null;
  /** Szablony PDF protokołów (do 5; czcionki, logo). */
  report_template?: ReportTemplateSet | null;
  /** Nazwy kategorii budżetu, z których liczą się „Wydatki dnia”. */
  daily_spending_categories?: string[] | null;
  /** Push w dniu terminu płatności rachunku stałego. */
  notif_bills?: boolean;
  main_view: string;
  /** Układ planu na ekranie głównym (main_view = "day_view"): jeden dzień albo tydzień. */
  dashboard_layout?: DashboardLayout;
  /** Znaczniki planu dnia stale rozwinięte; pozostałe są zwinięte do ikony z wartością. */
  expanded_widgets?: DashboardWidgetId[];
  /** Zadania bez godziny nad planem dnia (telefon i wąskie okno; szerzej lista zadań stoi obok planu). */
  show_unscheduled_tasks?: boolean;

  sort_people: string;
  hide_priority_5: boolean;
  /** Pisma: sprawy oczekujące na odpowiedź na górze listy. */
  letters_awaiting_first?: boolean;
  /**
   * Niewykonane zadania z minionych dni przechodzą na dzień dzisiejszy
   * (bez zadań cyklicznych i rachunków stałych). Wyłącznik w Ustawieniach → Zadania.
   */
  task_rollover?: boolean;
  /**
   * Nazwy kategorii budżetu, których transakcje mają być wypisane w podsumowaniu roku
   * (np. „Majątkowe”). Pusta lista – żadna kategoria nie jest wypisywana.
   */
  year_report_categories?: string[] | null;

  sort_bills: string;

  daily_spending_limit?: number | null;
  daily_steps_goal?: number | null;
  /** Cel dzienny wody w litrach. */
  water_goal_l?: number | null;
  /** Pełne godziny powiadomień (0–23), do pięciu na typ. */
  notif_water_hours?: number[] | null;
  notif_steps?: boolean;
  notif_steps_hours?: number[] | null;
  notif_spending?: boolean;
  notif_spending_hours?: number[] | null;
  /** Peron, opóźnienie i odwołanie pociągu – sprawdzane bez otwierania aplikacji. */
  notif_trains?: boolean;

  /** Tryb energii włączony (wybór poziomu w porannym briefingu). */
  energy_mode_enabled?: boolean;
  /** Konfiguracja poziomów energii; null = domyślna (lib/energy.ts). */
  energy_profiles?: EnergyProfiles | null;
  /** Poziom wybrany na dzień `energy_date`; historia nie jest przechowywana. */
  energy_level?: EnergyLevel | null;
  energy_date?: string | null;

  /** Poranny briefing włączony (karta na planie dnia). */
  brief_morning_enabled?: boolean;
  /** Wieczorny briefing włączony. */
  brief_evening_enabled?: boolean;
  /** Wyłączone pozycje wieczornej listy kontrolnej (klucze z lib/dailyBrief.ts). */
  brief_checklist_off?: string[] | null;
  /** Dzień ostatniego otwarcia modułu Poczta – odhacza pozycję „Poczta”. */
  mail_checked_on?: string | null;
  /** Godzina porannego briefingu „HH:mm” (karta na planie dnia i push). */
  brief_morning_time?: string;
  /** Godzina wieczornego briefingu „HH:mm”. */
  brief_evening_time?: string;
  /** Wieczorny briefing: podsumowanie dnia, plan na jutro albo oba. */
  brief_evening_mode?: BriefEveningMode;
  /** Dzień (yyyy-MM-dd), w którym użytkownik zamknął kartę porannego briefingu. */
  brief_dismissed_morning?: string | null;
  /** Dzień (yyyy-MM-dd), w którym użytkownik zamknął kartę wieczornego briefingu. */
  brief_dismissed_evening?: string | null;
}

export type EnergyLevel = "low" | "medium" | "high";

export interface EnergyProfile {
  /** Najniższa ważność nadal widoczna: 1–5 (1 = najwyższy priorytet). */
  max_priority: number;
  hide_routines: boolean;
}

export type EnergyProfiles = Record<EnergyLevel, EnergyProfile>;

export type BriefEveningMode = "summary" | "tomorrow" | "both";

/** „week” – wczoraj, dzień widoku i 5 kolejnych dni (components/dashboard/WeekView.tsx). */
export type DashboardLayout = "day" | "week";

export interface EmailByIdRow {
  id: string;
  email: string;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  subscription: string | { endpoint: string; keys?: { p256dh: string; auth: string } };
  user_agent?: string;
  last_used?: string;
}
