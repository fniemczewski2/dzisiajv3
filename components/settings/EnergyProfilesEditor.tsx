// components/settings/EnergyProfilesEditor.tsx
//
// Konfiguracja trybu energii: dla każdego poziomu najniższy widoczny priorytet i ukrywanie rutyn.

import React from "react";
import { ToggleSwitch } from "@/components/ui/CommonButtons";
import { ENERGY_LEVELS } from "@/lib/energy";
import type { EnergyLevel, EnergyProfile, EnergyProfiles } from "@/types/settings";

export default function EnergyProfilesEditor({
  value,
  onChange,
}: Readonly<{ value: EnergyProfiles; onChange: (next: EnergyProfiles) => void }>) {
  const patch = (level: EnergyLevel, change: Partial<EnergyProfile>) =>
    onChange({ ...value, [level]: { ...value[level], ...change } });

  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-text">Poziomy energii</legend>
      <div className="space-y-3">
        {ENERGY_LEVELS.map(({ id, label }) => (
          <div key={id} className="flex flex-wrap items-center gap-3">
            <span className="w-16 text-sm font-semibold text-text">{label}</span>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              Zadania do priorytetu
              <select
                aria-label={`Energia ${label.toLowerCase()}: zadania do priorytetu`}
                value={value[id].max_priority}
                onChange={(e) => patch(id, { max_priority: Number(e.target.value) })}
                className="input-field w-20"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <span className="ml-auto flex items-center gap-2 text-sm text-text-secondary">
              Ukryj rutyny
              <ToggleSwitch
                id={`energy_routines_${id}`}
                label={`Energia ${label.toLowerCase()}: ukryj rutyny`}
                checked={value[id].hide_routines}
                onChange={(v) => patch(id, { hide_routines: v })}
              />
            </span>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
