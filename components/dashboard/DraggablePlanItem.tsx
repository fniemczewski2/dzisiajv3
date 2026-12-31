// components/dashboard/DraggablePlanItem.tsx

import React from "react";
import { useDraggable } from "@dnd-kit/core";
import type { PlanItemType } from "@/types/schemas";

interface DraggablePlanItemProps {
  id: string;
  type: PlanItemType;
  /** Nazwa elementu dla czytników ekranu. */
  label: string;
  children: React.ReactNode;
  /** Dodatkowe dane przeciągania (np. dzień kolumny w widoku tygodnia). */
  data?: Readonly<Record<string, unknown>>;
}

export function DraggablePlanItem({ id, type, label, children, data }: Readonly<DraggablePlanItemProps>) {
  const isDraggable = type === "task" || type === "event" || type === "schema";

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: id,
    disabled: !isDraggable,
    data: { ...data, type },
  });

  return (
    <div
      // Klawiatura podnosi element tylko z fokusem na nim samym, nie na przyciskach w środku.
      ref={(node) => {
        setNodeRef(node);
        setActivatorNodeRef(node);
      }}
      // Grupa, nie „button”: w środku są przyciski, a przycisk nie może zawierać innych przycisków.
      {...(isDraggable ? { ...attributes, role: "group", "aria-label": label } : {})}
      {...(isDraggable ? listeners : {})}
      // „manipulation” (nie „none”): przewijanie palcem po elemencie działa, a przeciąganie
      // uruchamia dopiero przytrzymanie (TOUCH_DRAG_DELAY_MS w hooks/useDashboardDnd.ts).
      style={
        isDraggable
          ? { touchAction: "manipulation", WebkitUserSelect: "none", WebkitTouchCallout: "none", userSelect: "none" }
          : { touchAction: "auto" }
      }
      className={
        isDraggable
          ? "cursor-grab rounded-lg focus-visible:ring-2 focus-visible:ring-primary/70 active:cursor-grabbing"
          : ""
      }
    >
      <div
        className={`pointer-events-auto relative transition-[opacity,transform] duration-200 ${
          isDragging ? "scale-[0.98] opacity-40" : "scale-100 opacity-100"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
