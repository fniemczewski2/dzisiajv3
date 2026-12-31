// components/dashboard/DailyPlan.tsx

import React, { useState } from "react";
import { planRows } from "@/lib/planGaps";
import { DroppableHourSlot } from "./DroppableHourSlot";
import { DraggablePlanItem } from "./DraggablePlanItem";
import { PlanItem } from "./PlanItem";
import { DroppableNextDay } from "./DroppableNextDay";
import { PlanItemData } from "@/types/schemas";
import { ChevronsUpDown } from "lucide-react";

interface DailyPlanProps {
  planByHour: Record<string, PlanItemData[]>;
  handleMarkAsDone: (id: string) => void;
  handleRemoveFromSchedule: (id: string) => void;
  /** Trwa przeciąganie rutyny – pokaż pole „na następny dzień”. */
  showNextDayDrop?: boolean;
  /** Trwa przeciąganie – wszystkie godziny widoczne, bez zwijania przerw. */
  dragging?: boolean;
  onShowEvent?: (id: string) => void;
}

export const DailyPlan = React.memo(
  ({
    planByHour,
    handleMarkAsDone,
    handleRemoveFromSchedule,
    showNextDayDrop,
    dragging,
    onShowEvent,
  }: Readonly<DailyPlanProps>) => {
    const [openGaps, setOpenGaps] = useState<ReadonlySet<string>>(() => new Set());
    const rows = planRows(planByHour);

    const renderHour = (timeKey: string) => (
      <DroppableHourSlot key={timeKey} time={timeKey}>
        {(planByHour[timeKey] ?? []).map((item) => (
          <DraggablePlanItem
            key={`${item.type}-${item.id}`}
            id={`plan-${item.type}-${item.id}`}
            type={item.type}
            label={item.title}
          >
            <PlanItem
              item={item}
              onMarkAsDone={handleMarkAsDone}
              onRemoveFromSchedule={handleRemoveFromSchedule}
              onShowEvent={onShowEvent}
            />
          </DraggablePlanItem>
        ))}
      </DroppableHourSlot>
    );

    return (
      <section className="lg:col-span-2">
        {/* Wysokość planu rezerwujemy z góry – godziny dochodzą po pobraniu danych i bez tego
            cała strona (łącznie ze stopką) przeskakiwała w dół (CLS). */}
        <div className="relative min-h-[60vh]">
          <div className="relative z-10 space-y-1">
            {rows.flatMap((row) => {
              if (row.kind === "hour") return renderHour(row.key);
              if (dragging || openGaps.has(row.key)) return row.hours.map(renderHour);
              return (
                <button
                  key={`gap-${row.key}`}
                  type="button"
                  onClick={() => setOpenGaps((prev) => new Set(prev).add(row.key))}
                  aria-expanded={false}
                  className="flex min-h-11 w-full items-center rounded-lg text-xs text-text-muted transition-colors hover:text-text"
                >
                  <span className="w-12 shrink-0 text-left font-semibold">{row.key}</span>
                  <span className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-line tabular-nums sm:mx-2">
                    <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    {row.key}–{row.end} wolne
                  </span>
                </button>
              );
            })}
            {showNextDayDrop && <DroppableNextDay />}
          </div>
        </div>
      </section>
    );
  }
);

DailyPlan.displayName = "DailyPlan";
