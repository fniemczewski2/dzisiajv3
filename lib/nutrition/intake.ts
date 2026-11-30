// lib/nutrition/intake.ts
//
// Sumowanie spożycia z pozycji posiłków i porównanie z normami profilu.
// Wartości produktów są na 100 g, więc każda pozycja skaluje się ilością.
//
// Ocena jest wskazówką, nie diagnozą: pokazuje odległość od normy populacyjnej dla osoby zdrowej.

import { DIETS, NUTRIENTS, type NutrientKey, type NutrientTargets, type NutritionProfile } from "./nutrients";
import { dailyTargets } from "./nutrients";

/** Wartości produktu na 100 g (albo 100 ml). Brak danych to null, nie zero – zera zaniżałyby bilans. */
export type ProductNutrients = Partial<Record<NutrientKey, number | null>>;

export interface IntakeItem {
  amountG: number;
  product: ProductNutrients;
}

export type IntakeTotals = Record<NutrientKey, number>;

/** Suma spożycia z pozycji posiłków. */
export function sumIntake(items: readonly IntakeItem[]): IntakeTotals {
  const totals = {} as IntakeTotals;
  for (const { key } of NUTRIENTS) totals[key] = 0;
  for (const item of items) {
    const factor = Number(item.amountG) / 100;
    if (!Number.isFinite(factor) || factor <= 0) continue;
    for (const { key } of NUTRIENTS) {
      const value = item.product[key];
      if (typeof value === "number" && Number.isFinite(value)) totals[key] += value * factor;
    }
  }
  for (const { key } of NUTRIENTS) totals[key] = Math.round(totals[key] * 10) / 10;
  return totals;
}

/** Ocena jednego składnika względem normy i górnej granicy. */
export type IntakeStatus = "deficit" | "low" | "ok" | "high" | "excess";

export interface NutrientAssessment {
  key: NutrientKey;
  label: string;
  unit: string;
  intake: number;
  recommended: number;
  max: number | null;
  /** Udział normy: 1 = norma spełniona. */
  share: number;
  status: IntakeStatus;
  /** Dieta wskazuje ten składnik jako wymagający uwagi (np. B12 przy diecie wegańskiej). */
  watched: boolean;
}

/** Poniżej tej części normy mówimy o niedoborze; między progiem a normą – o niskiej podaży. */
const DEFICIT_SHARE = 0.7;
/** Powyżej tej części normy (przy braku ustalonej granicy) sygnalizujemy nadmiar. */
const HIGH_SHARE = 1.5;

function statusFor(intake: number, target: { recommended: number; max: number | null }): IntakeStatus {
  if (target.max !== null && intake > target.max) return "excess";
  if (target.recommended <= 0) return "ok";
  const share = intake / target.recommended;
  if (share < DEFICIT_SHARE) return "deficit";
  if (share < 1) return "low";
  if (share > HIGH_SHARE) return "high";
  return "ok";
}

/** Zestawienie spożycia z normami profilu – podstawa listy niedoborów i nadmiarów. */
export function assessIntake(
  totals: IntakeTotals,
  profile: NutritionProfile,
  targets: NutrientTargets = dailyTargets(profile)
): NutrientAssessment[] {
  const watch = new Set(DIETS[profile.diet].watch ?? []);
  return NUTRIENTS.map(({ key, label, unit }) => {
    const target = targets[key];
    const intake = totals[key] ?? 0;
    return {
      key,
      label,
      unit,
      intake,
      recommended: target.recommended,
      max: target.max,
      share: target.recommended > 0 ? Math.round((intake / target.recommended) * 100) / 100 : 0,
      status: statusFor(intake, target),
      watched: watch.has(key),
    };
  });
}

/** Składniki wymagające reakcji: najpierw przekroczenia granic, potem największe niedobory. */
export function intakeAlerts(assessments: readonly NutrientAssessment[]): NutrientAssessment[] {
  const problems = assessments.filter((a) => a.status !== "ok" && a.status !== "low");
  return [...problems].sort((a, b) => rank(a) - rank(b) || a.share - b.share);
}

function rank(a: NutrientAssessment): number {
  if (a.status === "excess") return 0;
  if (a.status === "deficit") return 1;
  return 2;
}
