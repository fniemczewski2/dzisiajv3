// components/widgets/DailyHeartRateWidget.tsx
//
// Ostatni pomiar tętna z dnia – znacznik tylko do odczytu.

import React from "react";
import { Heart } from "lucide-react";
import { getAppDate } from "@/lib/dateUtils";
import { useHeartRateDay } from "@/hooks/db/useHealthData";
import { HEART_RATE_LIMITS } from "@/config/constants";
import { WidgetChip } from "./WidgetShell";

interface DailyHeartRateWidgetProps {
  date?: string;
}

export default function DailyHeartRateWidget({ date }: Readonly<DailyHeartRateWidgetProps>) {
  const day = date ?? getAppDate();
  const heart = useHeartRateDay(day);
  // Ostatni pomiar doby; kopia przed sortowaniem – dane z cache zapytania nie mogą być zmieniane w miejscu.
  const heartRate = [...(heart?.data ?? [])].sort(
    (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
  )[0]?.bpm;

  if (heartRate === undefined || heartRate === null) return null;

  const [minLimit, maxLimit] = HEART_RATE_LIMITS;
  const range = maxLimit - minLimit;
  const percentage = Math.min(100, Math.max(0, ((heartRate - minLimit) / range) * 100));
  const isHeartRateNormal = heartRate >= minLimit && heartRate <= maxLimit;

  return (
    <WidgetChip
      Icon={Heart}
      label="Tętno"
      value={`${heartRate}\u00A0bpm`}
      progress={percentage}
      warn={!isHeartRateNormal}
    />
  );
}
