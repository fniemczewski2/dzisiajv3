// components/widgets/WaterTracker.tsx

import { formatAmount } from "@/lib/amountUtils";
import { Droplet } from "lucide-react";
import { useDailyHabits } from "@/hooks/db/useDailyHabits";
import { useState } from "react";
import WidgetShell from "./WidgetShell";

interface WaterTrackerProps {
  date?: string;
  /** Cel dzienny w litrach (ustawienie `water_goal_l`). */
  goal?: number;
}

export default function WaterTracker({ date, goal = 2 }: Readonly<WaterTrackerProps>) {
  const { habits, fetching, updateWater } = useDailyHabits(date);

  const [draft, setDraft] = useState<number | null>(null);
  const [renderedDate, setRenderedDate] = useState(date);
  if (date !== renderedDate) {
    setRenderedDate(date);
    setDraft(null);
  }

  if (!habits) return null;

  const savedWater = habits.water_amount ?? 0;
  const displayWater = (date === renderedDate ? draft : null) ?? savedWater;
  const fillPercent = (displayWater / goal) * 100;

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDraft(Number.parseFloat(e.target.value));
  };

  const handleSliderRelease = (e: React.SyntheticEvent<HTMLInputElement>) => {
    const finalWater = Number.parseFloat(e.currentTarget.value);
    setDraft(null);

    if (finalWater !== savedWater) {
      void updateWater(Number(finalWater.toFixed(1)));
    }
  };

  return (
    <WidgetShell
      id="water"
      Icon={Droplet}
      label="Woda"
      value={`${formatAmount(displayWater, 1)}\u00A0L`}
      progress={fillPercent}
    >
      <div className="widget flex flex-1 items-center justify-between px-3 py-3">
        <div className="mr-1 text-primary">
          <Droplet className="h-5 w-5 sm:h-6 sm:w-6" />
        </div>

        <div className="relative mx-2 h-3 flex-1 rounded-full border border-line bg-surface">
          <div
            className="absolute top-0 left-0 h-full rounded-full bg-secondary transition-all duration-75 ease-linear"
            style={{ width: `${Math.min(100, fillPercent)}%` }}
          />
          <div
            className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 transform rounded-full border-4 border-primary bg-on-solid transition-all duration-75 ease-linear sm:h-6 sm:w-6"
            style={{ left: `${Math.min(100, fillPercent)}%` }}
          />
          <input
            title="Poziom nawodnienia"
            aria-label="Poziom nawodnienia"
            aria-valuetext={`${displayWater} l z ${goal} l`}
            type="range"
            min="0"
            max={goal}
            step="0.1"
            value={displayWater}
            disabled={fetching}
            onChange={handleSliderChange}
            onPointerUp={handleSliderRelease}
            onKeyUp={handleSliderRelease}
            className="absolute inset-x-0 top-1/2 z-10 h-11 w-full -translate-y-1/2 cursor-pointer touch-none opacity-0"
          />
        </div>

        <div className="ml-2 text-right text-sm font-bold text-text-secondary tabular-nums sm:text-base">
          {formatAmount(displayWater, 1)}&nbsp;L
        </div>
      </div>
    </WidgetShell>
  );
}
