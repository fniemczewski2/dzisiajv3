// lib/nutrition/sources.ts
//
// Składniki, którymi można uzupełnić niedobór – bez przepisów, sam produkt i zawartość na 100 g.
// Lista jest celowo krótka i oparta na produktach podstawowych; wartości pochodzą z tabel składu
// (IŻŻ, USDA FoodData Central) i są przybliżone – służą do podpowiedzi, nie do bilansu.

import type { NutrientKey } from "./nutrients";

export interface NutrientSource {
  name: string;
  /** Zawartość składnika w 100 g produktu, w jednostce tego składnika. */
  per100g: number;
  /** Diety, przy których produkt jest dopuszczalny; brak = każda. */
  diets?: readonly ("vegetarian" | "vegan" | "keto")[];
}

/**
 * Produkty bogate w dany składnik. Kolejność nie ma znaczenia – wybór sortujemy zawartością
 * i filtrujemy dietą użytkownika (sourcesFor).
 */
const SOURCES: Partial<Record<NutrientKey, readonly NutrientSource[]>> = {
  iron_mg: [
    { name: "Wątróbka drobiowa", per100g: 9.2 },
    { name: "Soczewica czerwona (sucha)", per100g: 7.5, diets: ["vegetarian", "vegan"] },
    { name: "Pestki dyni", per100g: 8.8, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Tofu", per100g: 5.4, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Szpinak", per100g: 2.7, diets: ["vegetarian", "vegan", "keto"] },
  ],
  calcium_mg: [
    { name: "Ser twardy (gouda)", per100g: 820, diets: ["vegetarian", "keto"] },
    { name: "Sezam", per100g: 975, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Tofu wapniowe", per100g: 350, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Jarmuż", per100g: 150, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Jogurt naturalny", per100g: 120, diets: ["vegetarian"] },
  ],
  magnesium_mg: [
    { name: "Pestki dyni", per100g: 540, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Migdały", per100g: 270, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Kasza gryczana", per100g: 220, diets: ["vegetarian", "vegan"] },
    { name: "Gorzka czekolada 70%", per100g: 200, diets: ["vegetarian", "vegan"] },
  ],
  zinc_mg: [
    { name: "Ostrygi", per100g: 39 },
    { name: "Wołowina", per100g: 6.3, diets: ["keto"] },
    { name: "Pestki dyni", per100g: 7.6, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Soczewica (sucha)", per100g: 3.3, diets: ["vegetarian", "vegan"] },
  ],
  vitamin_d_ug: [
    { name: "Łosoś", per100g: 11, diets: ["keto"] },
    { name: "Śledź", per100g: 19, diets: ["keto"] },
    { name: "Żółtko jaja", per100g: 5.4, diets: ["vegetarian", "keto"] },
    { name: "Grzyby eksponowane na UV", per100g: 10, diets: ["vegetarian", "vegan", "keto"] },
  ],
  vitamin_b12_ug: [
    { name: "Wątróbka wołowa", per100g: 60 },
    { name: "Makrela", per100g: 8.7, diets: ["keto"] },
    { name: "Jaja", per100g: 1.1, diets: ["vegetarian", "keto"] },
    { name: "Napój roślinny wzbogacany", per100g: 0.4, diets: ["vegetarian", "vegan"] },
  ],
  folate_ug: [
    { name: "Soczewica (sucha)", per100g: 480, diets: ["vegetarian", "vegan"] },
    { name: "Szpinak", per100g: 195, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Szparagi", per100g: 150, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Awokado", per100g: 81, diets: ["vegetarian", "vegan", "keto"] },
  ],
  fiber_g: [
    { name: "Nasiona chia", per100g: 34, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Otręby pszenne", per100g: 42, diets: ["vegetarian", "vegan"] },
    { name: "Fasola biała (sucha)", per100g: 15, diets: ["vegetarian", "vegan"] },
    { name: "Siemię lniane", per100g: 27, diets: ["vegetarian", "vegan", "keto"] },
  ],
  protein_g: [
    { name: "Pierś z kurczaka", per100g: 31, diets: ["keto"] },
    { name: "Twaróg chudy", per100g: 19, diets: ["vegetarian", "keto"] },
    { name: "Tempeh", per100g: 19, diets: ["vegetarian", "vegan", "keto"] },
    { name: "Soczewica (sucha)", per100g: 25, diets: ["vegetarian", "vegan"] },
  ],
};

/**
 * Produkty, którymi można uzupełnić dany składnik, posortowane malejąco zawartością.
 * Dla diety wegetariańskiej, wegańskiej i ketogenicznej odfiltrowujemy produkty niezgodne.
 */
export function sourcesFor(key: NutrientKey, diet: string, limit = 4): NutrientSource[] {
  const all = SOURCES[key] ?? [];
  const restricted = diet === "vegetarian" || diet === "vegan" || diet === "keto";
  const allowed = restricted ? all.filter((s) => s.diets?.includes(diet as "vegetarian" | "vegan" | "keto")) : [...all];
  return allowed.toSorted((a, b) => b.per100g - a.per100g).slice(0, limit);
}
