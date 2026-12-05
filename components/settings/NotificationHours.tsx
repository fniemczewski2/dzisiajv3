// components/settings/NotificationHours.tsx
//
// Godziny powiadomień dla typów zależnych od celu dnia (woda, kroki, wydatki) oraz sam cel wody.
// Tylko pełne godziny i najwyżej MAX_NOTIF_HOURS na typ – cron chodzi raz na godzinę i sprawdza,
// czy bieżąca godzina jest na liście.

import React, { useId, useState } from "react";
import { X } from "lucide-react";
import { AddButton } from "@/components/ui/CommonButtons";
import { useSettings } from "@/hooks/db/useSettings";
import { MAX_NOTIF_HOURS } from "@/config/constants";
import type { Settings } from "@/types/settings";

type HoursKey = "notif_water_hours" | "notif_steps_hours" | "notif_spending_hours";

const ROWS: { key: HoursKey; label: string; goal: string }[] = [
  { key: "notif_water_hours", label: "Nawodnienie", goal: "cel poniżej" },
  { key: "notif_steps_hours", label: "Kroki", goal: "cel w sekcji Zdrowie" },
  { key: "notif_spending_hours", label: "Wydatki", goal: "limit w sekcji Finanse" },
];

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const label = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export default function NotificationHours() {
  const id = useId();
  const { settings, updateSettings } = useSettings();
  const [pending, setPending] = useState<HoursKey | null>(null);
  const [goal, setGoal] = useState<string | null>(null);

  if (!settings) return null;

  const hoursOf = (key: HoursKey): number[] => {
    const value = settings[key as keyof Settings];
    return Array.isArray(value) ? (value as number[]) : [];
  };

  const save = async (key: HoursKey, hours: number[]) => {
    setPending(key);
    await updateSettings({ [key]: [...new Set(hours)].sort((a, b) => a - b).slice(0, MAX_NOTIF_HOURS) });
    setPending(null);
  };

  const saveGoal = async (value: string) => {
    const parsed = Number(value.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    await updateSettings({ water_goal_l: Math.round(parsed * 10) / 10 });
    setGoal(null);
  };

  return (
    <section className="space-y-4 border-t border-line pt-4">
      <h3 className="section-title">Godziny powiadomień</h3>

      {ROWS.map((row) => {
        const hours = hoursOf(row.key);
        const free = HOURS.filter((hour) => !hours.includes(hour));
        const full = hours.length >= MAX_NOTIF_HOURS;
        return (
          <div key={row.key} className="space-y-2">
            <p className="text-sm font-medium text-text">
              {row.label} <span className="text-text-muted">· {row.goal}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {hours.map((hour) => (
                <button
                  key={hour}
                  type="button"
                  disabled={pending === row.key}
                  onClick={() =>
                    void save(
                      row.key,
                      hours.filter((h) => h !== hour)
                    )
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-sm text-text tabular-nums hover:bg-surface-hover"
                  aria-label={`Usuń godzinę ${label(hour)} (${row.label})`}
                >
                  {label(hour)}
                  <X className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </button>
              ))}
              {hours.length === 0 && <span className="text-sm text-text-muted">Brak – powiadomienia wyłączone.</span>}
            </div>
            {!full && (
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor={`${id}-${row.key}`}>
                  Dodaj godzinę: {row.label}
                </label>
                <select
                  id={`${id}-${row.key}`}
                  className="input-field w-28"
                  value=""
                  disabled={pending === row.key}
                  onChange={(e) => e.target.value !== "" && void save(row.key, [...hours, Number(e.target.value)])}
                >
                  <option value="">Dodaj…</option>
                  {free.map((hour) => (
                    <option key={hour} value={hour}>
                      {label(hour)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        );
      })}

      <div>
        <label htmlFor={`${id}-water-goal`} className="form-label">
          Cel dzienny wody (l):
        </label>
        <div className="flex items-center gap-2">
          <input
            id={`${id}-water-goal`}
            className="input-field w-28 tabular-nums"
            inputMode="decimal"
            value={goal ?? String(settings.water_goal_l ?? 2)}
            onChange={(e) => setGoal(e.target.value)}
          />
          {goal !== null && <AddButton ariaLabel="Zapisz cel wody" onClick={() => void saveGoal(goal)} />}
        </div>
      </div>
    </section>
  );
}
