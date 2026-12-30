// components/calendar/BirthdayIndicator.tsx
//
// Dni szczególne miesiąca (święta, urodziny, imieniny, rocznice) – oznaczenia i lista w wyborze daty planu dnia
// i w Kalendarzu.

import { useMemo } from "react";
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from "date-fns";
import { Cake, Gift, Heart, Star, type LucideIcon } from "lucide-react";
import { useEvents, useVirtualBirthdayEvents } from "@/hooks/db/useEvents";
import { eventSpansDate } from "@/lib/dateUtils";
import { getPolishHolidays } from "@/lib/holidays";

const SPECIAL_KEYWORDS = ["nday_", "bday_", "birthday", "urodziny", "imieniny", "rocznica"];

export interface SpecialDay {
  key: string;
  /** „yyyy-MM-dd” */
  date: string;
  title: string;
  kind: "Święto" | "Urodziny" | "Imieniny" | "Rocznica";
}

export const SPECIAL_DAY_ICONS: Record<SpecialDay["kind"], LucideIcon> = {
  Święto: Star,
  Urodziny: Cake,
  Imieniny: Gift,
  Rocznica: Heart,
};

export function useSpecialDays(month: Date): SpecialDay[] {
  const from = format(startOfMonth(month), "yyyy-MM-dd");
  const to = format(endOfMonth(month), "yyyy-MM-dd");
  const virtualEvents = useVirtualBirthdayEvents();
  const { events } = useEvents(from, to, virtualEvents);

  return useMemo(() => {
    const first = new Date(`${from}T00:00:00`);
    const holidays = getPolishHolidays(first.getFullYear());
    const candidates = events.filter((event) => {
      const text = `${event.id} ${event.title} ${event.description || ""}`.toLowerCase();
      return SPECIAL_KEYWORDS.some((keyword) => text.includes(keyword));
    });

    return eachDayOfInterval({ start: first, end: endOfMonth(first) }).flatMap((day) => {
      const date = format(day, "yyyy-MM-dd");
      const list: SpecialDay[] = [];
      if (holidays[date]) list.push({ key: `holiday-${date}`, date, title: holidays[date], kind: "Święto" });
      for (const event of candidates) {
        if (!eventSpansDate(event, day)) continue;
        const text = `${event.id} ${event.title} ${event.description || ""}`.toLowerCase();
        let kind: SpecialDay["kind"] = "Urodziny";
        if (text.includes("nday_") || text.includes("imieniny")) kind = "Imieniny";
        else if (text.includes("rocznica")) kind = "Rocznica";
        list.push({
          key: `${event.id}-${date}`,
          date,
          title: event.title.replaceAll(/\u{1F382} |\u{1F389} /gu, ""),
          kind,
        });
      }
      return list;
    });
  }, [events, from]);
}

export default function SpecialDayList({
  days,
  onPick,
  className = "max-h-40 overflow-y-auto border-t border-line pt-2",
}: Readonly<{ days: readonly SpecialDay[]; onPick: (date: string) => void; className?: string }>) {
  if (days.length === 0) return null;
  return (
    <ul aria-label="Święta, urodziny i imieniny w miesiącu" className={className}>
      {days.map((day) => {
        const Icon = SPECIAL_DAY_ICONS[day.kind];
        return (
          <li key={day.key}>
            <button
              type="button"
              onClick={() => onPick(day.date)}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-text transition-colors hover:bg-surface"
            >
              <Icon className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span className="w-11 shrink-0 text-text-secondary tabular-nums">
                {day.date.slice(8, 10)}.{day.date.slice(5, 7)}
              </span>
              <span className="min-w-0 truncate">{day.title}</span>
              <span className="ml-auto shrink-0 text-xs text-text-secondary">{day.kind}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
