// components/dashboard/DailyBrief.tsx
//
// Briefing dnia na planie dnia (tylko dziś): poranny od brief_morning_time, wieczorny od brief_evening_time
// (każdy można wyłączyć: brief_morning_enabled / brief_evening_enabled). Sekcja bez treści nie jest pokazywana
// wcale; gdy pusta jest cała karta, nie pojawia się nawet jej nagłówek. Wieczorny ma podsumowanie dnia, listę
// kontrolną uzupełnienia włączonych modułów i plan na jutro (brief_evening_mode). Karta zostaje do zamknięcia
// przyciskiem; zamknięcie zapisuje się w ustawieniach i dotyczy bieżącego dnia.
// Karta jest domyślnie zwinięta do jednego wiersza ze skrótem; poranna pokazuje też kamienie milowe serii.
// Każda część pobiera swoje dane dopiero, gdy jest widoczna.

import React, { useId, useMemo, useState } from "react";
import { DayStreaks, useMilestoneStreaks } from "./DayStreaks";
import Link from "next/link";
import { addDays, format } from "date-fns";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Circle,
  Coins,
  ListChecks,
  ListTodo,
  Moon,
  Sunrise,
  TrainFront,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/hooks/db/useSettings";
import { useAuth } from "@/providers/AuthProvider";
import { useWeather } from "@/hooks/useWeather";
import { usePeople } from "@/hooks/db/usePeople";
import { useRecurringBills, useTransactions } from "@/hooks/db/useFinance";
import { useTasks } from "@/hooks/db/useTasks";
import { useEvents } from "@/hooks/db/useEvents";
import { useTrainsForDate } from "@/hooks/db/useTrains";
import { useEveningChecklist } from "@/hooks/useEveningChecklist";
import {
  appTimeHm,
  billsDue,
  briefVisibility,
  checklistProgress,
  eventTimeLabel,
  eveningParts,
  type ChecklistItem,
} from "@/lib/dailyBrief";
import { isSameAppDay } from "@/lib/dateUtils";
import { activeEnergy, filterByEnergy } from "@/lib/energy";
import EnergyPicker from "./EnergyPicker";
import { formatPln, monthRange } from "@/lib/finance";
import { ownedOrSharedFilter } from "@/lib/postgrestFilters";
import WeatherIcon, { weatherVisual } from "@/components/ui/WeatherIcon";
import type { Task } from "@/types/tasks";
import type { Event } from "@/types/events";
import type { TrackedTrain } from "@/types/transport";
import type { WeatherData } from "@/types/weather";

interface Props {
  today: string;
  tasks: readonly Task[];
  events: readonly Event[];
  trains: readonly TrackedTrain[];
}

/** Wieczorny brief podsumowuje dzień i zapowiada jutro, więc dzisiejsze pociągi są mu niepotrzebne. */
type EveningProps = Omit<Props, "trains">;

/** Pozycja sekcji: `lead` to wąska kolumna z godziną, `chip` – oznaczenie przy tytule. */
interface BriefItem {
  key: string;
  lead?: string;
  chip?: string;
  text: string;
  tone?: string;
}

interface BriefSectionData {
  key: string;
  label: string;
  Icon: LucideIcon;
  tone: string;
  items: BriefItem[];
}

/** Sekcja bez pozycji nie trafia do karty – pusty blok z zerem nie niesie informacji. */
function section(
  key: string,
  label: string,
  Icon: LucideIcon,
  tone: string,
  items: readonly BriefItem[]
): BriefSectionData | null {
  return items.length === 0 ? null : { key, label, Icon, tone, items: [...items] };
}

/** Pozycje z samych nazw (bez godziny). */
function plainItems(prefix: string, names: readonly string[], tone?: string): BriefItem[] {
  return names.map((text, i) => ({ key: `${prefix}-${i}`, text, tone }));
}

function eventItems(prefix: string, events: readonly Event[]): BriefItem[] {
  return events.map((e, i) => {
    const time = eventTimeLabel(e);
    return {
      key: `${prefix}-${e.id}-${i}`,
      lead: time ?? undefined,
      chip: time ? undefined : "cały dzień",
      text: e.title,
    };
  });
}

function trainItems(trains: readonly TrackedTrain[]): BriefItem[] {
  return trains.map((t, i) => ({
    key: `train-${t.trainNumber}-${i}`,
    lead: t.departureTime,
    text: `${[t.trainNumber, t.trainName].filter(Boolean).join(" ")}, ${t.from} → ${t.to}`,
  }));
}

function BriefSection({ data }: Readonly<{ data: BriefSectionData }>) {
  const { Icon, label, tone, items } = data;
  return (
    <section className="rounded-xl border border-line bg-surface p-3">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
        <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
        <span className="min-w-0 truncate">{label}</span>
        <span className="ml-auto rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-text-secondary tabular-nums">
          {items.length}
        </span>
      </h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((item) => (
          <li key={item.key} className="flex gap-2">
            {item.lead && <span className="w-11 shrink-0 text-text-secondary tabular-nums">{item.lead}</span>}
            <span className={`min-w-0 wrap-anywhere ${item.tone ?? "text-text"}`}>
              {item.text}
              {item.chip && (
                <span className="ml-2 rounded-full border border-line-strong px-1.5 py-0.5 align-middle text-xs text-text-secondary">
                  {item.chip}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pogoda jako kafel: ikona kodu WMO, temperatura teraz, zakres dnia i najbliższe godziny. */
function WeatherTile({ forecast, today }: Readonly<{ forecast: WeatherData; today: string }>) {
  const dayIdx = forecast.daily.time.indexOf(today);
  if (dayIdx < 0) return null;
  const daily = forecast.daily;
  const code = forecast.current_weather.weathercode;
  const { tone } = weatherVisual(code);
  const nowIso = forecast.current_weather.time.slice(0, 13);
  const start = Math.max(
    0,
    forecast.hourly.time.findIndex((t) => t.slice(0, 13) >= nowIso)
  );
  const hours = forecast.hourly.time.slice(start + 1, start + 5);

  return (
    <Link
      href="/weather"
      className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:bg-surface-hover"
    >
      <WeatherIcon code={code} className={`h-10 w-10 shrink-0 ${tone}`} labelled />
      <div className="min-w-0">
        <p className="text-xl leading-tight font-bold text-text tabular-nums">
          {Math.round(forecast.current_weather.temperature)}°C
        </p>
        <p className="text-xs text-text-secondary tabular-nums">
          {Math.round(daily.temperature_2m_min[dayIdx])}–{Math.round(daily.temperature_2m_max[dayIdx])}°C, opady{" "}
          {daily.precipitation_sum[dayIdx]} mm
        </p>
      </div>
      <ul className="ml-auto hidden shrink-0 gap-3 sm:flex">
        {hours.map((time, i) => {
          const idx = start + 1 + i;
          const hourCode = forecast.hourly.weathercode[idx];
          return (
            <li key={time} className="flex w-10 flex-col items-center gap-0.5">
              <span className="text-xs text-text-secondary tabular-nums">{time.slice(11, 13)}</span>
              <WeatherIcon code={hourCode} className={`h-4 w-4 ${weatherVisual(hourCode).tone}`} />
              <span className="text-xs font-semibold text-text tabular-nums">
                {Math.round(forecast.hourly.temperature_2m[idx])}°
              </span>
            </li>
          );
        })}
      </ul>
    </Link>
  );
}

function Checklist({ items }: Readonly<{ items: readonly ChecklistItem[] }>) {
  const { done, total } = checklistProgress(items);
  return (
    <section className="rounded-xl border border-line bg-surface p-3">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
        <ListChecks className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 truncate">Uzupełnienie dnia</span>
        <span className="ml-auto rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-text-secondary tabular-nums">
          {done}/{total}
        </span>
      </h3>
      <progress
        className="mb-2 h-1.5 w-full accent-primary"
        value={done}
        max={total}
        aria-label={`Uzupełnienie dnia: ${done} z ${total}`}
      />
      <ul>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm transition-colors hover:bg-surface-hover"
            >
              {item.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              )}
              <span className={item.done ? "text-text-secondary line-through" : "text-text"}>{item.label}</span>
              <span className="sr-only">{item.done ? ", uzupełnione" : ", do uzupełnienia"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BriefCard({
  title,
  summary,
  Icon,
  onDismiss,
  busy,
  children,
  empty,
}: Readonly<{
  title: string;
  summary: string;
  Icon: LucideIcon;
  onDismiss: () => void;
  busy: boolean;
  children: React.ReactNode;
  empty: boolean;
}>) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  // Karta bez treści nie ma czego pokazać – lepiej jej nie rysować niż wypełniać słowem „brak”.
  if (empty) return null;
  const headingId = `brief-${title.replaceAll(/\s+/g, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={headingId} className="card w-full max-w-none self-start overflow-hidden">
      <div className={`flex items-center gap-2 py-2 pr-2 pl-3 ${open ? "border-b border-line" : ""}`}>
        <h2 id={headingId} className="section-title min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={open ? bodyId : undefined}
            className="flex min-h-11 w-full items-center gap-3 text-left"
          >
            <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{title}</span>
              <span className="block truncate text-xs font-normal text-text-secondary">{summary}</span>
            </span>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-text-muted transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </h2>
        <button
          type="button"
          onClick={onDismiss}
          disabled={busy}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:opacity-60"
          aria-label={`Zamknij: ${title}`}
          title="Zamknij do jutra"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div id={bodyId} className="space-y-3 p-4 sm:p-5">
          {children}
        </div>
      )}
    </section>
  );
}

/** Skrót zwiniętej karty: liczba pozycji w sekcjach. */
function sectionSummary(sections: readonly BriefSectionData[]): string[] {
  return sections.map((s) => `${s.label}: ${s.items.length}`);
}

function useOverdueTasks(today: string, enabled: boolean) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const query = useQuery({
    queryKey: ["brief-overdue-tasks", userId ?? null, today],
    enabled: enabled && Boolean(userId),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, due_date")
        .or(ownedOrSharedFilter("user_id", "for_user_id", userId as string))
        .lt("due_date", today)
        .neq("status", "done")
        .order("due_date", { ascending: true })
        .limit(20)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as Array<Pick<Task, "id" | "title" | "due_date">>;
    },
  });
  return query.data ?? [];
}

const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" });

function MorningBrief({
  today,
  tasks,
  events,
  trains,
  onDismiss,
  busy,
}: Props & { onDismiss: () => void; busy: boolean }) {
  const { settings, updateSettings } = useSettings();
  const energy = activeEnergy(settings, today);
  const { forecast, error: weatherError } = useWeather();
  const { getPeopleToContact } = usePeople();
  const { bills } = useRecurringBills();
  const range = monthRange(today.slice(0, 7));
  const { transactions } = useTransactions(range);
  const overdue = useOverdueTasks(today, true);
  const milestones = useMilestoneStreaks(today);
  const due = useMemo(() => billsDue(bills, transactions, today), [bills, transactions, today]);

  const pending = filterByEnergy(
    tasks.filter((t) => t.status !== "done" && t.due_date === today),
    energy
  );
  // Kafel pogody tylko z danymi – komunikat o ich braku nie jest treścią briefingu.
  const weather = forecast && !weatherError ? <WeatherTile forecast={forecast} today={today} /> : null;

  const sections = [
    section(
      "tasks",
      "Zadania na dziś",
      ListTodo,
      "text-primary",
      plainItems(
        "task",
        pending.map((t) => t.title)
      )
    ),
    section(
      "overdue",
      "Zaległe",
      AlertTriangle,
      "text-warning",
      overdue.map((t) => ({ key: `overdue-${t.id}`, lead: t.due_date?.slice(5), text: t.title }))
    ),
    section("events", "Spotkania", CalendarClock, "text-info", eventItems("event", events)),
    section("bills", "Rachunki", Coins, "text-warning", [
      ...due.dueToday.map((b) => ({ key: `bill-${b.id}`, text: `${b.name} ${formatPln(b.amount)}`, chip: "dziś" })),
      ...due.overdue.map((b) => ({
        key: `overdue-bill-${b.id}`,
        text: `${b.name} ${formatPln(b.amount)}`,
        chip: "zaległy",
        tone: "text-danger",
      })),
    ]),
    section("trains", "Pociągi", TrainFront, "text-info", trainItems(trains)),
    section(
      "contact",
      "Kontakt",
      Users,
      "text-primary",
      plainItems(
        "person",
        getPeopleToContact.slice(0, 5).map((p) => `${p.first_name} ${p.last_name}`.trim())
      )
    ),
  ].filter((s): s is BriefSectionData => s !== null);

  const summary = [
    ...(forecast && weather ? [`${Math.round(forecast.current_weather.temperature)}°C`] : []),
    ...(milestones.length > 0 ? [`Postępy: ${milestones.length}`] : []),
    ...sectionSummary(sections),
    ...(settings.energy_mode_enabled && !energy ? ["energia do wyboru"] : []),
  ];

  return (
    <BriefCard
      title="Poranny briefing"
      summary={summary.join(" · ") || dayLabel(today)}
      Icon={Sunrise}
      onDismiss={onDismiss}
      busy={busy}
      empty={!settings.energy_mode_enabled && !weather && sections.length === 0 && milestones.length === 0}
    >
      {settings.energy_mode_enabled && (
        <EnergyPicker
          value={energy?.level ?? null}
          onChange={(level) => void updateSettings({ energy_level: level, energy_date: today })}
        />
      )}
      {weather}
      <DayStreaks streaks={milestones} />
      {sections.map((s) => (
        <BriefSection key={s.key} data={s} />
      ))}
    </BriefCard>
  );
}

/** Sekcje „Jutro” – puste pomijamy, więc dzień bez planów nie dokłada pustych bloków. */
function useTomorrowSections(today: string, enabled: boolean): BriefSectionData[] {
  const tomorrow = format(addDays(new Date(`${today}T12:00:00`), 1), "yyyy-MM-dd");
  const { tasks } = useTasks(enabled ? tomorrow : "", enabled ? tomorrow : "");
  const { events } = useEvents(enabled ? tomorrow : "", enabled ? tomorrow : "");
  const { trains } = useTrainsForDate(enabled ? tomorrow : "");
  if (!enabled) return [];
  const pending = tasks.filter((t) => t.status !== "done");
  return [
    section(
      "tomorrow-tasks",
      "Jutro: zadania",
      ListTodo,
      "text-primary",
      plainItems(
        "tomorrow-task",
        pending.map((t) => t.title)
      )
    ),
    section("tomorrow-events", "Jutro: spotkania", CalendarClock, "text-info", eventItems("tomorrow-event", events)),
    section("tomorrow-trains", "Jutro: pociągi", TrainFront, "text-info", trainItems(trains)),
  ].filter((s): s is BriefSectionData => s !== null);
}

function EveningBrief({
  today,
  tasks,
  events,
  onDismiss,
  busy,
}: EveningProps & { onDismiss: () => void; busy: boolean }) {
  const { settings } = useSettings();
  const parts = eveningParts(settings.brief_evening_mode);
  const { people, getPeopleToContact } = usePeople();
  const { bills } = useRecurringBills();
  const range = monthRange(today.slice(0, 7));
  const { transactions } = useTransactions(range);
  const due = useMemo(() => billsDue(bills, transactions, today), [bills, transactions, today]);

  const todays = tasks.filter((t) => t.due_date === today);
  const left = todays.filter((t) => t.status !== "done");
  const tomorrowSections = useTomorrowSections(today, parts.tomorrow);
  const { items: checklist } = useEveningChecklist({
    today,
    enabled: parts.summary,
    tasksLeft: left.length,
    billsLeft: due.dueToday.length + due.overdue.length,
    peopleToContact: getPeopleToContact.length,
    contactedToday: people.some((p) => p.last_contact_date && isSameAppDay(p.last_contact_date, today)),
  });

  const summarySections = parts.summary
    ? [
        section(
          "done",
          "Zrobione",
          CheckCircle2,
          "text-success",
          plainItems(
            "done",
            todays.filter((t) => t.status === "done").map((t) => t.title),
            "text-text-secondary"
          )
        ),
        section(
          "left",
          "Do zrobienia",
          Circle,
          "text-warning",
          plainItems(
            "left",
            left.map((t) => t.title)
          )
        ),
        section("events", "Spotkania", CalendarClock, "text-info", eventItems("evening-event", events)),
      ].filter((s): s is BriefSectionData => s !== null)
    : [];

  const showChecklist = parts.summary && checklist.length > 0;

  const progress = checklistProgress(checklist);
  const summary = [
    ...(showChecklist ? [`Uzupełnienie: ${progress.done}/${progress.total}`] : []),
    ...sectionSummary([...summarySections, ...tomorrowSections]),
  ];

  return (
    <BriefCard
      title="Wieczorny briefing"
      summary={summary.join(" · ") || dayLabel(today)}
      Icon={Moon}
      onDismiss={onDismiss}
      busy={busy}
      empty={!showChecklist && summarySections.length === 0 && tomorrowSections.length === 0}
    >
      {showChecklist && <Checklist items={checklist} />}
      {[...summarySections, ...tomorrowSections].map((s) => (
        <BriefSection key={s.key} data={s} />
      ))}
    </BriefCard>
  );
}

export default function DailyBrief(props: Readonly<Props>) {
  const { settings, updateSettings } = useSettings();
  const now = useNow(60_000);
  const [busy, setBusy] = useState(false);
  const visible = briefVisibility(settings, props.today, appTimeHm(now));
  if (!visible.morning && !visible.evening) return null;

  const dismiss = async (key: "brief_dismissed_morning" | "brief_dismissed_evening") => {
    setBusy(true);
    await updateSettings({ [key]: props.today });
    setBusy(false);
  };

  return (
    <div className={`grid grid-cols-1 gap-4 ${visible.morning && visible.evening ? "lg:grid-cols-2" : ""}`}>
      {visible.morning && (
        <MorningBrief {...props} busy={busy} onDismiss={() => void dismiss("brief_dismissed_morning")} />
      )}
      {visible.evening && (
        <EveningBrief {...props} busy={busy} onDismiss={() => void dismiss("brief_dismissed_evening")} />
      )}
    </div>
  );
}
