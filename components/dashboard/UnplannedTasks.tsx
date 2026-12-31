// components/dashboard/UnplannedTasks.tsx
//
// Zadania bez godziny nad planem dnia, w wyglądzie pozycji planu; przytrzymanie i przeciągnięcie na godzinę je planuje.
// Włącza ustawienie `show_unscheduled_tasks`. Od `lg` lista zadań stoi obok planu, więc ta jest ukryta.

import React from "react";
import type { Task } from "@/types/tasks";
import { unplannedTaskDragId } from "@/hooks/useDashboardDnd";
import { DraggablePlanItem } from "./DraggablePlanItem";
import { PlanItem } from "./PlanItem";

interface UnplannedTasksProps {
  tasks: Task[];
  onMarkAsDone: (id: string) => void;
}

export const UnplannedTasks = React.memo(({ tasks, onMarkAsDone }: Readonly<UnplannedTasksProps>) => {
  if (tasks.length === 0) return null;
  return (
    <section aria-label="Zadania bez godziny" className="border-b border-line pb-1 lg:hidden">
      {tasks.map((task) => (
        <DraggablePlanItem key={task.id} id={unplannedTaskDragId(task.id)} type="task" label={task.title}>
          <PlanItem
            item={{ id: String(task.id), title: task.title, type: "task", data: task }}
            onMarkAsDone={onMarkAsDone}
          />
        </DraggablePlanItem>
      ))}
    </section>
  );
});

UnplannedTasks.displayName = "UnplannedTasks";
