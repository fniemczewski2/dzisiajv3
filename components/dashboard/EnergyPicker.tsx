// components/dashboard/EnergyPicker.tsx
//
// Wybór poziomu energii na dziś (poranny briefing).

import React from "react";
import { BatteryMedium } from "lucide-react";
import { ENERGY_LEVELS } from "@/lib/energy";
import type { EnergyLevel } from "@/types/settings";

export default function EnergyPicker({
  value,
  onChange,
  disabled,
}: Readonly<{ value: EnergyLevel | null; onChange: (level: EnergyLevel) => void; disabled?: boolean }>) {
  return (
    <fieldset className="rounded-xl border border-line bg-surface p-3">
      <legend className="sr-only">Twoja energia dzisiaj</legend>
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-text" aria-hidden="true">
        <BatteryMedium className="h-4 w-4 text-primary" /> Twoja energia dzisiaj
      </p>
      <div className="grid grid-cols-3 gap-2">
        {ENERGY_LEVELS.map((level) => (
          <button
            key={level.id}
            type="button"
            aria-pressed={value === level.id}
            disabled={disabled}
            onClick={() => onChange(level.id)}
            className={`min-h-11 rounded-lg border px-2 text-sm font-medium disabled:opacity-60 ${
              value === level.id
                ? "border-primary bg-info-soft font-bold text-text"
                : "border-line-strong text-text-secondary hover:text-text"
            }`}
          >
            {level.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
