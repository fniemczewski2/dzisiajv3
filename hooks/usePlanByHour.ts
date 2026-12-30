// hooks/usePlanByHour.ts

import { useNow } from "@/hooks/useNow";
import { useMemo } from "react";
import type { PlanItemData, Schema, DailyOverride } from "@/types/schemas";
import type { Event } from "@/types/events";
import type { Task } from "@/types/tasks";
import type { WorkLog } from "@/types/worklogs";
import type { TrackedTrain } from "@/types/transport";
import { planHourKey } from "@/lib/trainPlan";

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6);

function getHourStr(dateStr: string | null | undefined): string | undefined {
  if (!dateStr) return;
  try {
    if (/^\d{2}:\d{2}$/.test(dateStr)) {
      return dateStr.split(":")[0];
    }
    const normalized = dateStr.replace(" ", "T");
    const parts = normalized.split("T");

    if (parts.length > 1) {
      const hour = parts[1].split(":")[0];
      if (hour && !Number.isNaN(Number(hour))) {
        return hour.padStart(2, "0");
      }
    }
  } catch {
    return;
  }
}

interface UsePlanByHourArgs {
  schemas: Schema[];
  events: Event[];
  workLogs: WorkLog[];
  scheduledTasks: Task[];
  /** Bilety na ten dzień (useTrainsForDate). */
  trains?: TrackedTrain[];
  currentDayOfWeek: number;
  /**
   * Schemat wybrany na ten dzień (useDaySchemaChoice). undefined = dawne
   * zachowanie: pierwszy schemat obejmujący dzień tygodnia; null = bez schematu.
   */
  activeSchema?: Schema | null;
  isToday: boolean;
  overrides: DailyOverride[];
  /** Tryb energii: bez rutyn (ze schematu i przeniesionych). */
  hideRoutines?: boolean;
  /** Trwa przeciąganie: wszystkie godziny, także minione i puste (cele upuszczenia). */
  showAllHours?: boolean;
}

/**
 * Extracted from DayView.tsx: builds the hour -> plan-items map that
 * DailyPlan renders, and (for today only) trims hours that are fully in the
 * past with nothing still relevant to show. Kept as its own hook so the
 * layout-heavy DayView component doesn't also own this data-shaping logic.
 */
export function usePlanByHour({
  schemas,
  events,
  workLogs,
  scheduledTasks,
  trains = [],
  currentDayOfWeek,
  activeSchema,
  isToday,
  overrides,
  hideRoutines = false,
  showAllHours,
}: UsePlanByHourArgs): Record<string, PlanItemData[]> {
  const now = useNow();

  return useMemo(() => {
    const map: Record<string, PlanItemData[]> = {};
    HOURS.forEach((h) => {
      map[`${String(h).padStart(2, "0")}:00`] = [];
    });

    const todaySchema =
      activeSchema === undefined ? schemas.find((s) => s.days?.includes(currentDayOfWeek)) : activeSchema;
    if (!hideRoutines && todaySchema?.entries) {
      todaySchema.entries.forEach((entry, idx) => {
        const schemaId = `schema-${idx}`;
        const override = overrides.find((o) => o.schema_id === schemaId);
        if (override?.is_hidden) return;

        const rawTime = override?.new_time || entry.time;
        const timeMatch = /\d{2}:\d{2}/.exec(rawTime);
        const timeToUse = timeMatch ? timeMatch[0] : rawTime;

        const h = timeToUse.split(":")[0].padStart(2, "0");
        const key = `${h}:00`;

        if (map[key]) {
          map[key].push({
            id: schemaId,
            title: entry.label,
            type: "schema",
          });
        }
      });
    }

    // Rutyny przeniesione z poprzedniego dnia – niezależne od schematu tego dnia.
    if (!hideRoutines) {
      overrides.forEach((o) => {
        if (!o.carried_label || o.is_hidden) return;
        const match = /^(\d{2}):\d{2}/.exec(o.new_time ?? "");
        const key = match ? `${match[1]}:00` : "";
        map[key]?.push({ id: o.schema_id, title: o.carried_label, type: "schema" });
      });
    }

    events.forEach((event) => {
      const h = getHourStr(event.start_time);
      if (h) {
        const key = `${h}:00`;
        if (map[key]) {
          map[key].push({ id: event.id, title: event.title, type: "event", data: event });
        }
      }
    });

    scheduledTasks.forEach((task) => {
      if (!task.scheduled_time) return;
      const h = getHourStr(task?.scheduled_time);
      if (h) {
        const key = `${h}:00`;
        if (map[key]) {
          map[key].push({ id: String(task.id), title: task.title, type: "task", data: task });
        }
      }
    });

    workLogs.forEach((w) => {
      const h = getHourStr(w.start_time);
      if (h) {
        const key = `${h}:00`;
        if (map[key]) {
          map[key].push({ id: String(w.id), title: w.description, type: "worklog", data: w });
        }
      }
    });

    trains.forEach((train) => {
      const key = planHourKey(train);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push({
        id: train.id,
        title: [train.trainName, train.trainNumber].filter(Boolean).join(" ") || "Pociąg",
        type: "train",
        train,
      });
      map[key].sort((a, b) => {
        if (a.type === "train" && b.type === "train") {
          return (a.train?.departureTime ?? "").localeCompare(b.train?.departureTime ?? "");
        }
        if (a.type === "train") return -1;
        if (b.type === "train") return 1;
        return 0;
      });
    });

    if (isToday && !showAllHours) {
      const currentHour = now.getHours();
      const filteredMap: Record<string, PlanItemData[]> = {};

      Object.keys(map).forEach((timeKey) => {
        const hourNum = Number.parseInt(timeKey.split(":")[0], 10);

        if (hourNum < currentHour) {
          const shouldKeepPastHour = map[timeKey].some((item) => {
            if (item.type === "task" || item.type === "schema" || item.type === "worklog" || item.type === "train")
              return true;

            if (item.type === "event" && item.data?.end_time) {
              const endH = getHourStr(item.data.end_time);
              if (endH) {
                return Number.parseInt(endH, 10) >= currentHour;
              }
            }
            return false;
          });

          if (shouldKeepPastHour) {
            filteredMap[timeKey] = map[timeKey];
          }
        } else {
          filteredMap[timeKey] = map[timeKey];
        }
      });
      return filteredMap;
    }

    return map;
  }, [
    schemas,
    activeSchema,
    events,
    workLogs,
    scheduledTasks,
    trains,
    currentDayOfWeek,
    isToday,
    overrides,
    hideRoutines,
    showAllHours,
    now,
  ]);
}
