// components/widgets/DailyStepsWidget.tsx
//
// Kroki dnia – znacznik tylko do odczytu z paskiem względem celu.

import React from "react";
import { Footprints } from "lucide-react";
import { getAppDate } from "@/lib/dateUtils";
import { useHealthDays } from "@/hooks/db/useHealthData";
import { formatSteps } from "@/lib/health/format";
import { useSettings } from "@/hooks/db/useSettings";
import { WidgetChip } from "./WidgetShell";

export default function DailyStepsWidget({ date }: Readonly<{ date?: string }>) {
  const day = date ?? getAppDate();
  const { data } = useHealthDays(day, day);
  const { settings } = useSettings();

  const steps = data?.[0]?.steps;
  if (steps === undefined || steps === null) return null;

  const goal = settings.daily_steps_goal || 10000;

  const percentage = goal > 0 ? Math.min(100, Math.max(0, (steps / goal) * 100)) : 0;

  const isGoalReached = steps >= goal;

  return (
    <WidgetChip Icon={Footprints} label="Kroki" value={formatSteps(steps)} progress={percentage} warn={isGoalReached} />
  );
}
