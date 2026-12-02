// lib/nutrition/nutrients.ts
//
// Składniki śledzone w module posiłków, ich jednostki oraz normy dzienne.
//
// Normy pochodzą z „Norm żywienia dla populacji Polski” (NIZP-PZH, dawniej IŻŻ) i zależą od płci oraz wieku.
// Zweryfikowane wobec dokumentu: współczynniki PAL, RDA białka w g/kg m.c., zakresy RI dla węglowodanów
// i tłuszczów, AI błonnika i AI sodu. Wartości mikroelementów (żelazo, wapń, magnez, cynk, witamina D,
// B12, foliany) czekają na weryfikację wobec wydania 2024 – progi zostawiamy, bo mieszczą się w zakresie
// dotychczasowych wydań, ale nie są potwierdzone źródłem.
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
/**
 * Poziom aktywności = współczynnik PAL z norm (mnożnik podstawowej przemiany materii):
 * 1,4 praca siedząca, 1,6 praca siedząca z 30–60 min ruchu dziennie, 1,8 praca fizyczna lub regularny
 * trening, 2,0 ciężka praca fizyczna albo sport wyczynowy.
 */
export type Activity = "low" | "moderate" | "high" | "veryHigh";

/** Współczynniki PAL (Normy żywienia dla populacji Polski, dorośli od 19 lat). */
const PAL: Record<Activity, number> = { low: 1.4, moderate: 1.6, high: 1.8, veryHigh: 2.0 };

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

/**
 * RDA białka w g/kg masy ciała na dobę: 0,90 dla dorosłych 19–65 lat i 1,10 powyżej 65 lat
 * (wyższa norma zapobiega sarkopenii). Normy krajowe nie podają dla białka zakresu procentowego.
 */
const PROTEIN_RDA_PER_KG = { adult: 0.9, senior: 1.1 } as const;

/** Referencyjne zakresy spożycia (RI) jako udział energii – górne granice dla makroskładników. */
const RI_MAX_SHARE = { carbs: 0.65, fat: 0.35 } as const;

/** Progi wiekowe norm: młodzi dorośli, dorośli, 51+, 66+. */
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
    // AI błonnika nie zależy od płci: 25 g/d dla dorosłych 19–65 lat.
    fiber_g: 25,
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

/**
 * Górne granice bezpiecznego spożycia. Normy krajowe nie wyznaczają własnych wartości UL i odsyłają
 * do EFSA (a tam, gdzie EFSA nie ustaliła UL – do IOM/FNB), więc bierzemy je stamtąd. Wyjątkiem jest sód:
 * granica odpowiada zaleceniu WHO, czyli 5 g soli kuchennej dziennie.
 */
const UPPER_LIMITS: Partial<Record<NutrientKey, number>> = {
  sodium_mg: 2000,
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
    // AI sodu maleje z wiekiem: 1500 mg (19–50), 1300 mg (51–65), 1200 mg (66+).
    adjusted.sodium_mg = band === "51-65" ? 1300 : 1200;
  }
  // AI błonnika po 65. roku życia spada z 25 g do 20 g.
  if (band === "66+") adjusted.fiber_g = 20;
  // Po menopauzie zapotrzebowanie na żelazo spada do poziomu jak u mężczyzn.
  if (sex === "female" && (band === "51-65" || band === "66+")) adjusted.iron_mg = 10;
  return adjusted;
}

/** Podstawowa przemiana materii (Mifflin-St Jeor) pomnożona przez aktywność. */
export function dailyEnergy(profile: NutritionProfile): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + (profile.sex === "male" ? 5 : -161);
  return Math.round(base * PAL[profile.activity]);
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

  const target = (key: NutrientKey, recommended: number): NutrientTarget => {
    const max = UPPER_LIMITS[key] ?? null;
    // Mnożnik diety nie może wypchnąć normy ponad granicę bezpieczeństwa: przy diecie ketogenicznej
    // zwiększone zapotrzebowanie na sód (1500 × 2) przekroczyłoby limit WHO, a wtedy każdy dzień
    // zgodny z normą byłby jednocześnie przekroczeniem granicy.
    const capped = max === null ? recommended : Math.min(recommended, max);
    return { recommended: Math.round(capped * 10) / 10, max };
  };

  const macro = (share: number, kcalPerGram: number) => (energy * share) / kcalPerGram;

  const result = {} as NutrientTargets;
  result.kcal = { recommended: energy, max: null };
  // Białko: norma krajowa jest w g/kg m.c., ale diety wysokobiałkowe i ketogeniczna podnoszą podaż –
  // bierzemy wyższą z dwóch wartości, żeby norma nigdy nie spadła poniżej RDA.
  const proteinRda = profile.weightKg * (profile.age > 65 ? PROTEIN_RDA_PER_KG.senior : PROTEIN_RDA_PER_KG.adult);
  result.protein_g = target("protein_g", Math.max(proteinRda, macro(diet.macroShare.protein, KCAL_PER_GRAM.protein)));

  // Węglowodany i tłuszcze: norma z udziału wybranej diety, granica z RI (45–65% i 20–35% energii).
  // Przy diecie celowo wychodzącej poza RI (ketogeniczna) granicą jest udział samej diety – inaczej
  // każdy dzień zgodny z dietą byłby zgłaszany jako przekroczenie.
  // W górę, żeby granica nigdy nie wypadła poniżej normy przy tej samej diecie (zaokrąglenie w dół
  // dawałoby „przekroczenie” dla dnia zgodnego z normą).
  const riMax = (share: number, riShare: number, kcalPerGram: number) =>
    Math.ceil(macro(Math.max(share, riShare), kcalPerGram));
  result.carbs_g = {
    ...target("carbs_g", macro(diet.macroShare.carbs, KCAL_PER_GRAM.carbs)),
    max: riMax(diet.macroShare.carbs, RI_MAX_SHARE.carbs, KCAL_PER_GRAM.carbs),
  };
  result.fat_g = {
    ...target("fat_g", macro(diet.macroShare.fat, KCAL_PER_GRAM.fat)),
    max: riMax(diet.macroShare.fat, RI_MAX_SHARE.fat, KCAL_PER_GRAM.fat),
  };

  for (const { key } of NUTRIENTS) {
    if (result[key]) continue;
    const base = micro[key] ?? 0;
    const factor = diet.microFactors?.[key] ?? 1;
    result[key] = target(key, base * factor);
  }
  return result;
}
