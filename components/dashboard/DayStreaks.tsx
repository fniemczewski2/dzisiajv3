// components/dashboard/DayStreaks.tsx
//
// Sekcja „Postępy” porannego briefingu: serie, które mają dziś kamień milowy (getMilestoneMessage).

import React, { useMemo } from "react";
import { Trophy } from "lucide-react";
import { getMilestoneMessage, useStreaks } from "@/hooks/db/useStreaks";

export function useMilestoneStreaks(today: string) {
  const { streaks } = useStreaks();
  return useMemo(
    () =>
      (streaks ?? [])
        .map((s) => ({ ...s, milestone: getMilestoneMessage(s.start_date, `${today}T12:00:00`) }))
        .filter((s) => s.milestone !== ""),
    [streaks, today]
  );
}

export function DayStreaks({ streaks }: Readonly<{ streaks: ReturnType<typeof useMilestoneStreaks> }>) {
  if (streaks.length === 0) return null;
  return (
    <section className="rounded-xl border border-line bg-surface p-3">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
        <Trophy className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        Postępy
      </h3>
      <ul className="space-y-1.5 text-sm">
        {streaks.map((streak) => (
          <li key={streak.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-text">{streak.name}</span>
            <span className="shrink-0 rounded-lg border border-warning-line bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
              {streak.milestone}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
