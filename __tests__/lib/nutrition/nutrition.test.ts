// __tests__/lib/nutrition/nutrition.test.ts

import { describe, it, expect } from "vitest";
import { dailyEnergy, dailyTargets, type NutritionProfile } from "@/lib/nutrition/nutrients";
import { assessIntake, intakeAlerts, sumIntake } from "@/lib/nutrition/intake";
import { sourcesFor } from "@/lib/nutrition/sources";

const base: NutritionProfile = {
  sex: "male",
  age: 21,
  weightKg: 75,
  heightCm: 180,
  activity: "moderate",
  diet: "standard",
};

describe("normy", () => {
  it("energia rośnie z aktywnością", () => {
    expect(dailyEnergy({ ...base, activity: "high" })).toBeGreaterThan(dailyEnergy(base));
  });

  it("dieta zmienia proporcje makro przy tej samej energii", () => {
    const standard = dailyTargets(base);
    const keto = dailyTargets({ ...base, diet: "keto" });
    expect(keto.kcal.recommended).toBe(standard.kcal.recommended);
    expect(keto.carbs_g.recommended).toBeLessThan(standard.carbs_g.recommended / 3);
    expect(keto.fat_g.recommended).toBeGreaterThan(standard.fat_g.recommended);
  });

  it("dieta zmienia też normy mikroelementów", () => {
    const vegan = dailyTargets({ ...base, diet: "vegan" });
    expect(vegan.iron_mg.recommended).toBeCloseTo(18, 0); // 10 mg × 1,8
    expect(dailyTargets({ ...base, diet: "keto" }).sodium_mg.recommended).toBe(3000);
  });

  it("normy zależą od płci i wieku", () => {
    expect(dailyTargets({ ...base, sex: "female" }).iron_mg.recommended).toBe(18);
    expect(dailyTargets({ ...base, sex: "female", age: 60 }).iron_mg.recommended).toBe(10);
    expect(dailyTargets({ ...base, age: 60 }).calcium_mg.recommended).toBe(1200);
  });
});

describe("spożycie", () => {
  it("skaluje wartości produktu ilością", () => {
    const totals = sumIntake([
      { amountG: 200, product: { protein_g: 10, iron_mg: 2 } },
      { amountG: 50, product: { protein_g: 20, iron_mg: null } },
    ]);
    expect(totals.protein_g).toBe(30);
    expect(totals.iron_mg).toBe(4);
  });

  it("brak danych nie zaniża bilansu zerem", () => {
    expect(sumIntake([{ amountG: 100, product: {} }]).calcium_mg).toBe(0);
  });

  it("rozpoznaje niedobór, normę i przekroczenie granicy", () => {
    const targets = dailyTargets(base);
    const totals = sumIntake([
      { amountG: 100, product: { iron_mg: 1, sodium_mg: 4000, calcium_mg: targets.calcium_mg.recommended } },
    ]);
    const byKey = new Map(assessIntake(totals, base, targets).map((a) => [a.key, a]));
    expect(byKey.get("iron_mg")?.status).toBe("deficit");
    expect(byKey.get("sodium_mg")?.status).toBe("excess");
    expect(byKey.get("calcium_mg")?.status).toBe("ok");
  });

  it("alerty pokazują najpierw przekroczenia, potem niedobory", () => {
    const totals = sumIntake([{ amountG: 100, product: { sodium_mg: 5000, iron_mg: 0 } }]);
    const alerts = intakeAlerts(assessIntake(totals, base));
    expect(alerts[0].key).toBe("sodium_mg");
    expect(alerts.some((a) => a.key === "iron_mg" && a.status === "deficit")).toBe(true);
  });

  it("dieta wskazuje składniki do pilnowania", () => {
    const vegan = { ...base, diet: "vegan" as const };
    const watched = assessIntake(sumIntake([]), vegan)
      .filter((a) => a.watched)
      .map((a) => a.key);
    expect(watched).toContain("vitamin_b12_ug");
  });
});

describe("składniki uzupełniające", () => {
  it("dla diety wegańskiej nie proponuje produktów odzwierzęcych", () => {
    const names = sourcesFor("iron_mg", "vegan").map((s) => s.name);
    expect(names).not.toContain("Wątróbka drobiowa");
    expect(names).toContain("Pestki dyni");
  });

  it("sortuje malejąco zawartością", () => {
    const values = sourcesFor("calcium_mg", "standard").map((s) => s.per100g);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });
});
