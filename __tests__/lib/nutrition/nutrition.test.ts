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
    // Mnożnik 2 dałby 3000 mg, ale norma nie przekracza granicy WHO (2000 mg sodu = 5 g soli).
    expect(dailyTargets({ ...base, diet: "keto" }).sodium_mg.recommended).toBe(2000);
  });

  it("energia liczy się współczynnikiem PAL z norm", () => {
    const bmr = 10 * 75 + 6.25 * 180 - 5 * 21 + 5;
    expect(dailyEnergy({ ...base, activity: "low" })).toBe(Math.round(bmr * 1.4));
    expect(dailyEnergy({ ...base, activity: "veryHigh" })).toBe(Math.round(bmr * 2.0));
  });

  it("białko nie spada poniżej RDA w g/kg masy ciała", () => {
    // 0,90 g/kg dla dorosłych, 1,10 g/kg powyżej 65 lat.
    expect(dailyTargets({ ...base, weightKg: 75, activity: "low" }).protein_g.recommended).toBeGreaterThanOrEqual(67.5);
    expect(
      dailyTargets({ ...base, age: 70, weightKg: 75, activity: "low" }).protein_g.recommended
    ).toBeGreaterThanOrEqual(82.5);
  });

  it("granice makro biorą się z zakresów RI, a dieta spoza RI nie jest zgłaszana jako przekroczenie", () => {
    const standard = dailyTargets(base);
    expect(standard.fat_g.max).toBe(Math.ceil((standard.kcal.recommended * 0.35) / 9));
    const keto = dailyTargets({ ...base, diet: "keto" });
    expect(keto.fat_g.max).toBeGreaterThanOrEqual(keto.fat_g.recommended);
  });

  it("błonnik i sód zmieniają się z wiekiem", () => {
    expect(dailyTargets(base).fiber_g.recommended).toBe(25);
    expect(dailyTargets({ ...base, age: 70 }).fiber_g.recommended).toBe(20);
    expect(dailyTargets({ ...base, age: 60 }).sodium_mg.recommended).toBe(1300);
    expect(dailyTargets({ ...base, age: 70 }).sodium_mg.recommended).toBe(1200);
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
