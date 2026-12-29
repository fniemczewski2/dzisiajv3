// components/dashboard/DroppableNextDay.tsx
//
// Pole na dole planu dnia, widoczne w trakcie przeciągania rutyny: upuszczenie przenosi ją na następny dzień.

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { CalendarArrowDown } from "lucide-react";

export const NEXT_DAY_DROP_ID = "next-day";

export function DroppableNextDay() {
  const { isOver, setNodeRef } = useDroppable({ id: NEXT_DAY_DROP_ID });
  return (
    <div
      ref={setNodeRef}
      className={`mt-2 ml-12 flex min-h-20 items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm font-semibold ${
        isOver ? "border-primary bg-info-soft text-text" : "border-line-strong text-text-secondary"
      }`}
    >
      <CalendarArrowDown className="h-5 w-5" aria-hidden="true" />
      Przenieś na następny dzień
    </div>
  );
}
