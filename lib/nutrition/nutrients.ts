// lib/nutrition/nutrients.ts
//
// Składniki śledzone w module posiłków, ich jednostki oraz normy dzienne.
//
// Normy pochodzą z „Norm żywienia dla populacji Polski” (IŻŻ/NIZP-PZH) i zależą od płci oraz wieku.
// Obok normy (zalecane spożycie) trzymamy górny limit – przesycenie składnikiem jest tak samo warte
// zasygnalizowania jak niedobór, zwłaszcza przy sodzie, żelazie i witaminie D.
//
// Wartości są punktem odniesienia dla osoby zdrowej i nie zastępują porady dietetyka ani lekarza.

export type NutrientKey =
  | "kcal"
  | "protein_g"
  | "carbs_g"
  | "fat_g"
  | "fiber_g"
  | "sodium_mg"
  | "iron_mg"
  | "calcium_mg"
  | "magnesium_mg"
  | "zinc_mg"
  | "vitamin_d_ug"
  | "vitamin_b12_ug"
  | "folate_ug";

export interface NutrientMeta {
  key: NutrientKey;
  label: string;
  unit: "kcal" | "g" | "mg" | "µg";
}

export const NUTRIENTS: readonly NutrientMeta[] = [
  { key: "kcal", label: "Energia", unit: "kcal" },
  { key: "protein_g", label: "Białko", unit: "g" },
  { key: "carbs_g", label: "Węglowodany", unit: "g" },
  { key: "fat_g", label: "Tłuszcze", unit: "g" },
  { key: "fiber_g", label: "Błonnik", unit: "g" },
  { key: "sodium_mg", label: "Sód", unit: "mg" },
  { key: "iron_mg", label: "Żelazo", unit: "mg" },
  { key: "calcium_mg", label: "Wapń", unit: "mg" },
  { key: "magnesium_mg", label: "Magnez", unit: "mg" },
  { key: "zinc_mg", label: "Cynk", unit: "mg" },
  { key: "vitamin_d_ug", label: "Witamina D", unit: "µg" },
  { key: "vitamin_b12_ug", label: "Witamina B12", unit: "µg" },
  { key: "folate_ug", label: "Kwas foliowy", unit: "µg" },
];

export type Sex = "female" | "male";
/** Poziom aktywności – mnożnik podstawowej przemiany materii. */
export type Activity = "low" | "moderate" | "high";

export interface NutritionProfile {
  sex: Sex;
  /** Wiek w latach – normy zmieniają się w progach 19, 31, 51, 66. */
  age: number;
  weightKg: number;
  heightCm: number;
  activity: Activity;
  diet: DietKey;
}

/** Norma i górny limit jednego składnika; limit null = brak ustalonej granicy. */
export interface NutrientTarget {
  recommended: number;
  max: number | null;
}

export type NutrientTargets = Record<NutrientKey, NutrientTarget>;

/** Progi wiekowe norm (IŻŻ): młodzi dorośli, dorośli, 51+, 66+. */
function ageBand(age: number): "19-30" | "31-50" | "51-65" | "66+" {
  if (age <= 30) return "19-30";
  if (age <= 50) return "31-50";
  if (age <= 65) return "51-65";
  return "66+";
}

/** Zalecane spożycie mikroelementów i błonnika według płci i wieku. */
const MICRO_BY_SEX: Record<Sex, Record<NutrientKey, number | null>> = {
  female: {
    kcal: null,
    protein_g: null,
    carbs_g: null,
    fat_g: null,
    fiber_g: 25,
    sodium_mg: 1500,
    iron_mg: 18,
    calcium_mg: 1000,
    magnesium_mg: 320,
    zinc_mg: 8,
    vitamin_d_ug: 15,
    vitamin_b12_ug: 2.4,
    folate_ug: 400,
  },
  male: {
    kcal: null,
    protein_g: null,
    carbs_g: null,
    fat_g: null,
    fiber_g: 30,
    sodium_mg: 1500,
    iron_mg: 10,
    calcium_mg: 1000,
    magnesium_mg: 420,
    zinc_mg: 11,
    vitamin_d_ug: 15,
    vitamin_b12_ug: 2.4,
    folate_ug: 400,
  },
};

/** Górne granice bezpiecznego spożycia (EFSA/IŻŻ); null = brak ustalonej granicy. */
const UPPER_LIMITS: Partial<Record<NutrientKey, number>> = {
  sodium_mg: 2300,
  iron_mg: 45,
  calcium_mg: 2500,
  magnesium_mg: 350, // dotyczy magnezu z suplementów; z żywności granicy nie ustalono
  zinc_mg: 25,
  vitamin_d_ug: 100,
  folate_ug: 1000,
};

/** Zapotrzebowanie po 51. i 66. roku życia rośnie dla wapnia i witaminy D. */
function withAgeAdjustments(sex: Sex, age: number, base: Record<NutrientKey, number | null>) {
  const band = ageBand(age);
  const adjusted = { ...base };
  if (band === "51-65" || band === "66+") {
    adjusted.calcium_mg = 1200;
    adjusted.vitamin_d_ug = 20;
  }
  // Po menopauzie zapotrzebowanie na żelazo spada do poziomu jak u mężczyzn.
  if (sex === "female" && (band === "51-65" || band === "66+")) adjusted.iron_mg = 10;
  return adjusted;
}

/** Podstawowa przemiana materii (Mifflin-St Jeor) pomnożona przez aktywność. */
export function dailyEnergy(profile: NutritionProfile): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + (profile.sex === "male" ? 5 : -161);
  const factor = { low: 1.3, moderate: 1.55, high: 1.8 }[profile.activity];
  return Math.round(base * factor);
}

export type DietKey = "standard" | "vegetarian" | "vegan" | "keto" | "lowCarb" | "highProtein";

export interface DietRules {
  label: string;
  /** Udział energii z makroskładników (sumuje się do 1). */
  macroShare: { protein: number; carbs: number; fat: number };
  /** Mnożniki norm mikroelementów – dieta zmienia zapotrzebowanie, nie tylko proporcje makro. */
  microFactors?: Partial<Record<NutrientKey, number>>;
  /** Składniki, na które przy tej diecie trzeba uważać (pokazywane nawet przy normie). */
  watch?: readonly NutrientKey[];
}

export const DIETS: Record<DietKey, DietRules> = {
  standard: {
    label: "Zwykła",
    macroShare: { protein: 0.17, carbs: 0.53, fat: 0.3 },
  },
  vegetarian: {
    label: "Wegetariańska",
    // Żelazo niehemowe wchłania się gorzej – norma wyższa o 80% (zalecenie IŻŻ/WHO).
    macroShare: { protein: 0.17, carbs: 0.53, fat: 0.3 },
    microFactors: { iron_mg: 1.8, zinc_mg: 1.5 },
    watch: ["iron_mg", "zinc_mg", "vitamin_b12_ug"],
  },
  vegan: {
    label: "Wegańska",
    macroShare: { protein: 0.18, carbs: 0.52, fat: 0.3 },
    microFactors: { iron_mg: 1.8, zinc_mg: 1.5, calcium_mg: 1.1 },
    watch: ["iron_mg", "zinc_mg", "vitamin_b12_ug", "vitamin_d_ug", "calcium_mg"],
  },
  keto: {
    label: "Ketogeniczna",
    macroShare: { protein: 0.2, carbs: 0.07, fat: 0.73 },
    // Przy niskiej podaży węglowodanów organizm traci więcej sodu, magnezu i potasu z moczem.
    microFactors: { sodium_mg: 2, magnesium_mg: 1.2 },
    watch: ["fiber_g", "sodium_mg", "magnesium_mg"],
  },
  lowCarb: {
    label: "Niskowęglowodanowa",
    macroShare: { protein: 0.25, carbs: 0.25, fat: 0.5 },
    microFactors: { sodium_mg: 1.4 },
    watch: ["fiber_g"],
  },
  highProtein: {
    label: "Wysokobiałkowa",
    macroShare: { protein: 0.3, carbs: 0.4, fat: 0.3 },
  },
};

/** Kalorie na gram makroskładnika. */
const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const;

/** Normy dzienne dla profilu: makro z energii i udziałów diety, mikro z tabel skorygowanych o dietę. */
export function dailyTargets(profile: NutritionProfile): NutrientTargets {
  const energy = dailyEnergy(profile);
  const diet = DIETS[profile.diet];
  const micro = withAgeAdjustments(profile.sex, profile.age, MICRO_BY_SEX[profile.sex]);

  const target = (key: NutrientKey, recommended: number): NutrientTarget => ({
    recommended: Math.round(recommended * 10) / 10,
    max: UPPER_LIMITS[key] ?? null,
  });

  const macro = (share: number, kcalPerGram: number) => (energy * share) / kcalPerGram;

  const result = {} as NutrientTargets;
  result.kcal = { recommended: energy, max: null };
  result.protein_g = target("protein_g", macro(diet.macroShare.protein, KCAL_PER_GRAM.protein));
  result.carbs_g = target("carbs_g", macro(diet.macroShare.carbs, KCAL_PER_GRAM.carbs));
  result.fat_g = target("fat_g", macro(diet.macroShare.fat, KCAL_PER_GRAM.fat));

  for (const { key } of NUTRIENTS) {
    if (result[key]) continue;
    const base = micro[key] ?? 0;
    const factor = diet.microFactors?.[key] ?? 1;
    result[key] = target(key, base * factor);
  }
  return result;
}
