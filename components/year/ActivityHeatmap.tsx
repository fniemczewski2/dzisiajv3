// components/year/ActivityHeatmap.tsx
//
// Mapa aktywności: kolumny to tygodnie, wiersze to dni od poniedziałku.

import React from "react";
import type { Heatmap } from "@/lib/yearSummary/heatmap";

const LEVEL_CLASS = ["bg-line", "bg-primary/30", "bg-primary/50", "bg-primary/75", "bg-primary"] as const;

const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });

export default function ActivityHeatmap({ year, data }: Readonly<{ year: number; data: Heatmap }>) {
  return (
    <figure className="rounded-xl border border-line bg-surface p-3">
      <figcaption className="mb-2 text-sm text-text-secondary">
        Dni z aktywnością w {year}: <strong className="text-text tabular-nums">{data.activeDays}</strong>
      </figcaption>
      {/* Przewijalny obszar musi być osiągalny z klawiatury (axe: scrollable-region-focusable). */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section className="overflow-x-auto pb-1" tabIndex={0} aria-label={`Mapa aktywności ${year}`}>
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]" aria-hidden="true">
          {Array.from({ length: data.offset }, (_, i) => (
            <span key={`pad-${i}`} className="h-3 w-3" />
          ))}
          {data.days.map((day) => (
            <span
              key={day.date}
              className={`h-3 w-3 rounded-sm ${LEVEL_CLASS[day.level]}`}
              title={`${dayLabel(day.date)}: ${day.count}`}
            />
          ))}
        </div>
      </section>
      <p className="mt-2 flex items-center justify-end gap-1 text-xs text-text-secondary" aria-hidden="true">
        mniej
        {LEVEL_CLASS.map((c) => (
          <span key={c} className={`h-3 w-3 rounded-sm ${c}`} />
        ))}
        więcej
      </p>
    </figure>
  );
}
