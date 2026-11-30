// components/tasks/TaskList.tsx

import React from "react";
import TaskItem from "./TaskItem";
import { Task } from "@/types/tasks";
import NoResultsState from "../ui/NoResultsState";

interface TaskListProps {
  tasks: Task[];
  acceptTask: (id: string) => void;
  setDoneTask: (id: string, done?: boolean) => void;
  editTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  /** Odwołanie jednego terminu zadania cyklicznego. */
  skipTaskOccurrence?: (id: string) => Promise<boolean> | void;
  onTasksChange: () => void;
  userId: string;
  userOptions: string[];
  loading: boolean;
}

export default function TaskList({
  tasks,
  acceptTask,
  setDoneTask,
  editTask,
  deleteTask,
  skipTaskOccurrence,
  onTasksChange,
  userId,
  userOptions,
  loading,
}: Readonly<TaskListProps>) {
  if (tasks.length === 0) {
    return <NoResultsState text="zadań" />;
  }

  return (
    <div className="space-y-4">
      <ul className="mt-6 flex flex-wrap gap-4 sm:gap-6">
        {tasks.map((task) => (
          <li key={task.id} className="w-full md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]">
            <TaskItem
              task={task}
              acceptTask={acceptTask}
              setDoneTask={setDoneTask}
              editTask={editTask}
              deleteTask={deleteTask}
              skipTaskOccurrence={skipTaskOccurrence}
              onTasksChange={onTasksChange}
              userId={userId}
              userOptions={userOptions}
              loading={loading}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
