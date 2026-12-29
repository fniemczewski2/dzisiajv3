// components/dashboard/DailyPlan.tsx

import React from "react";
import { DroppableHourSlot } from "./DroppableHourSlot";
import { DraggablePlanItem } from "./DraggablePlanItem";
import { PlanItem } from "./PlanItem";
import { DroppableNextDay } from "./DroppableNextDay";
import { PlanItemData } from "@/types/schemas";

interface DailyPlanProps {
  planByHour: Record<string, PlanItemData[]>;
  handleMarkAsDone: (id: string) => void;
  handleRemoveFromSchedule: (id: string) => void;
  /** Trwa przeciąganie rutyny – pokaż pole „na następny dzień”. */
  showNextDayDrop?: boolean;
}

export const DailyPlan = React.memo(
  ({ planByHour, handleMarkAsDone, handleRemoveFromSchedule, showNextDayDrop }: Readonly<DailyPlanProps>) => {
    const visibleHours = Object.keys(planByHour).sort((a, b) => a.localeCompare(b));

    return (
      <section className="lg:col-span-2">
        {/* Wysokość planu rezerwujemy z góry – godziny dochodzą po pobraniu danych i bez tego
            cała strona (łącznie ze stopką) przeskakiwała w dół (CLS). */}
        <div className="relative min-h-[60vh]">
          <div className="relative z-10 space-y-1">
            {visibleHours.map((timeKey) => {
              const items = planByHour[timeKey] || [];

              return (
                <DroppableHourSlot key={timeKey} time={timeKey}>
                  {items.map((item) => (
                    <DraggablePlanItem
                      key={`${item.type}-${item.id}`}
                      id={`plan-${item.type}-${item.id}`}
                      type={item.type}
                    >
                      <PlanItem
                        item={item}
                        onMarkAsDone={handleMarkAsDone}
                        onRemoveFromSchedule={handleRemoveFromSchedule}
                      />
                    </DraggablePlanItem>
                  ))}
                </DroppableHourSlot>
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
