// types/meals.ts
//
// Typy modułu „Posiłki”: produkty (wartości zawsze na 100 g albo 100 ml), posiłki dnia i ich pozycje.
// Klucze składników pokrywają się z NutrientKey (lib/nutrition/nutrients.ts), żeby sumowanie spożycia
// nie wymagało mapowania nazw.

import type { NutrientKey } from "@/lib/nutrition/nutrients";

/** Skąd pochodzą wartości produktu – pokazujemy to przy pozycji, bo etykieta bywa mniej dokładna niż tabele. */
export type ProductSource = "manual" | "label" | "off";

/** „solid” – wartości na 100 g, „liquid” – na 100 ml. */
export type ProductBasis = "solid" | "liquid";

/** Pola odżywcze produktu; null = brak danych (zero zaniżałoby bilans dnia). */
export type ProductNutrientFields = Partial<Record<NutrientKey | "sugars_g" | "saturated_fat_g", number | null>>;

export interface FoodProduct extends ProductNutrientFields {
  id: string;
  user_id: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  source: ProductSource;
  basis: ProductBasis;
  created_at?: string;
  updated_at?: string;
}

export type NewFoodProduct = Omit<FoodProduct, "id" | "user_id" | "created_at" | "updated_at">;

/** Pory posiłków – kolejność listy dnia. */
export const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Śniadanie",
  lunch: "Obiad",
  dinner: "Kolacja",
  snack: "Przekąska",
};

export interface MealItem {
  id: string;
  meal_id: string;
  product_id: string | null;
  /** Porcja przepisu zamiast produktu; wartości liczymy z gramatury składników. */
  recipe_id: string | null;
  /** Nazwa z chwili dodania: usunięty produkt nie kasuje historii. */
  product_name: string;
  amount_g: number;
}

export interface Meal {
  id: string;
  user_id: string;
  date: string;
  slot: MealSlot;
  name: string | null;
  note: string | null;
  items: MealItem[];
}

export interface NewMeal {
  date: string;
  slot: MealSlot;
  name?: string | null;
  note?: string | null;
}

export interface NewMealItem {
  meal_id: string;
  product_id: string | null;
  recipe_id?: string | null;
  product_name: string;
  amount_g: number;
}

/** Wynik wyszukiwania w Open Food Facts (/api/nutrition/products) – jeszcze nie zapisany produkt. */
export interface ProductCandidate extends ProductNutrientFields {
  name: string;
  brand: string | null;
  barcode: string | null;
  basis: ProductBasis;
}
