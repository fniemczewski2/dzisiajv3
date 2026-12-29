// lib/energy.ts
//
// Tryb energii: poziom wybierany na dany dzień zawęża widok planu (zadania do ustalonego priorytetu,
// opcjonalnie bez rutyn). Niczego nie zapisuje w zadaniach – to tylko filtr widoku.

import type { EnergyLevel, EnergyProfile, EnergyProfiles, Settings } from "@/types/settings";

export const ENERGY_LEVELS: ReadonlyArray<{ id: EnergyLevel; label: string }> = [
  { id: "low", label: "Niska" },
  { id: "medium", label: "Średnia" },
  { id: "high", label: "Wysoka" },
];

export const DEFAULT_ENERGY_PROFILES: EnergyProfiles = {
  low: { max_priority: 2, hide_routines: true },
  medium: { max_priority: 3, hide_routines: false },
  high: { max_priority: 5, hide_routines: false },
};

/** Profile z bazy (jsonb) → komplet poziomów; błędne lub brakujące pola biorą wartości domyślne. */
export function normalizeEnergyProfiles(raw: unknown): EnergyProfiles {
  const source = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<EnergyLevel, Partial<EnergyProfile>>>;
  const one = (level: EnergyLevel): EnergyProfile => {
    const fallback = DEFAULT_ENERGY_PROFILES[level];
    const max = source[level]?.max_priority;
    const hide = source[level]?.hide_routines;
    return {
      max_priority:
        typeof max === "number" && Number.isInteger(max) && max >= 1 && max <= 5 ? max : fallback.max_priority,
      hide_routines: typeof hide === "boolean" ? hide : fallback.hide_routines,
    };
  };
  return { low: one("low"), medium: one("medium"), high: one("high") };
}

export interface ActiveEnergy extends EnergyProfile {
  level: EnergyLevel;
  label: string;
}

/** Poziom obowiązujący w dniu `date`; null, gdy tryb wyłączony albo nic na ten dzień nie wybrano. */
export function activeEnergy(
  settings: Pick<Settings, "energy_mode_enabled" | "energy_profiles" | "energy_level" | "energy_date">,
  date: string
): ActiveEnergy | null {
  if (!settings.energy_mode_enabled || settings.energy_date !== date) return null;
  const found = ENERGY_LEVELS.find((l) => l.id === settings.energy_level);
  if (!found) return null;
  return { level: found.id, label: found.label, ...normalizeEnergyProfiles(settings.energy_profiles)[found.id] };
}

/** Zadania widoczne przy danym poziomie. Czekające na akceptację zostają, żeby nie zniknęła prośba innej osoby. */
export function filterByEnergy<T extends { priority?: number | null; status?: string }>(
  tasks: readonly T[],
  energy: ActiveEnergy | null
): T[] {
  if (!energy) return [...tasks];
  return tasks.filter((t) => t.status === "waiting_for_acceptance" || (t.priority ?? 1) <= energy.max_priority);
}
