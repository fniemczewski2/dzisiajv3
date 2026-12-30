// components/widgets/DailyHeartRateWidget.tsx
import React, { useId } from "react";
import { Heart } from "lucide-react";
import { getAppDate } from "@/lib/dateUtils";
import { useHeartRateDay } from "@/hooks/db/useHealthData";
import { HEART_RATE_LIMITS } from "@/config/constants";
import WidgetShell from "./WidgetShell";

interface DailyHeartRateWidgetProps {
  date?: string;
}

export default function DailyHeartRateWidget({ date }: Readonly<DailyHeartRateWidgetProps>) {
  const id = useId();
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
  const barColor = isHeartRateNormal ? "bg-[var(--theme-fill)]" : "bg-warning";

  return (
    <WidgetShell
      id="heart"
      Icon={Heart}
      label="Tętno"
      value={`${heartRate}\u00A0bpm`}
      progress={percentage}
      warn={!isHeartRateNormal}
    >
      <section aria-labelledby={`${id}-h`} className="widget relative w-full overflow-hidden px-4 py-3">
        <h2 id={`${id}-h`} className="sr-only">
          Tętno
        </h2>
        <div className="flex items-center justify-between gap-3">
          <Heart className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          <div className="text-right text-sm font-bold text-text-secondary tabular-nums sm:text-base">
            {heartRate}&nbsp;bpm
          </div>
        </div>

        {/* Pasek postępu */}
        <div
          className={`absolute bottom-0 left-0 h-1 transition-all duration-500 ease-out ${barColor}`}
          style={{ width: `${percentage}%` }}
          aria-hidden="true"
        />
      </section>
    </WidgetShell>
  );
}
