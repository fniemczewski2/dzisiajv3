// components/widgets/DashboardWidgets.tsx

import React, { useCallback, useMemo, useState } from "react";
import TaskIcons from "./HabitIcons";
import WaterTracker from "./WaterTracker";
import DailySpendingForm from "./DailySpendingWidget";
import DailyStepsWidget from "./DailyStepsWidget";
import MoodWidget from "./MoodTracker";
import { getAppDate } from "@/lib/dateUtils";
import { Settings } from "@/types/settings";
import LoadingState from "../ui/LoadingState";
import { isPathEnabled } from "@/config/modules";
import DailyHeartRateWidget from "./DailyHeartRateWidget";
import { WidgetLayoutContext } from "./WidgetShell";
import type { DashboardWidgetId } from "@/config/widgets";

interface DashboardWidgetsProps {
  settings: Settings;
  loading: boolean;
  date?: string;
}

export const DashboardWidgets = React.memo(({ settings, loading, date }: Readonly<DashboardWidgetsProps>) => {
  const today = getAppDate();
  const [open, setOpen] = useState<ReadonlySet<DashboardWidgetId>>(() => new Set());
  const toggle = useCallback((id: DashboardWidgetId) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const pinnedIds = settings?.expanded_widgets;
  const layout = useMemo(() => ({ pinned: new Set(pinnedIds ?? []), open, toggle }), [pinnedIds, open, toggle]);
  if (!settings) return null;
  if (loading) return <LoadingState />;
  return (
    <WidgetLayoutContext.Provider value={layout}>
      <div className="@container w-full">
        <div className="widget-chips">
          {settings.show_habits && <TaskIcons date={date} />}
          {settings.show_water_tracker && <WaterTracker date={date} goal={settings.water_goal_l || 2} />}
          {isPathEnabled("/bills", settings.disabled_modules) && <DailySpendingForm date={date} />}
          {isPathEnabled("/training", settings.disabled_modules) && <DailyStepsWidget date={date} />}
          {isPathEnabled("/health", settings.disabled_modules) && <DailyHeartRateWidget date={date} />}
          {settings.show_mood_tracker && <MoodWidget date={date || today} />}
        </div>
      </div>
    </WidgetLayoutContext.Provider>
  );
});
DashboardWidgets.displayName = "DashboardWidgets";
