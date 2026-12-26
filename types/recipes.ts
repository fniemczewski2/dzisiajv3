// types/recipes.ts

/**
 * Jedyne źródło prawdy dla kategorii przepisów. Wartości muszą być zgodne
 * z enumem `public.recipe_category` w bazie (patrz migracja
 * 20260928000000_fix_recipe_category_enum.sql).
 */
export const RECIPE_CATEGORIES = ["śniadanie", "zupa", "danie główne", "przystawka", "sałatka", "deser"] as const;

export type RecipeCategory = (typeof RECIPE_CATEGORIES)[number];

export const DEFAULT_RECIPE_CATEGORY: RecipeCategory = "śniadanie";

export function isRecipeCategory(value: unknown): value is RecipeCategory {
  return typeof value === "string" && (RECIPE_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Składnik z gramaturą. `name` zgadza się z wpisem w `products` (ta sama lista, tylko z ilością),
 * `product_id` pozostaje po usuniętym module Posiłki i nie jest już nigdzie ustawiany ani czytany.
 */
export interface RecipeIngredient {
  name: string;
  /** Ilość w gramach (dla płynów: mililitrach – wartości produktu i tak liczymy na 100). */
  amount_g: number;
  product_id: string | null;
}

export interface Recipe {
  id: string;
  name: string;
  category: RecipeCategory;
  products: string[];
  description: string;
  /** Gramatura składników; null dla przepisów sprzed tej funkcji. */
  ingredients: RecipeIngredient[] | null;
  /** Masa gotowej potrawy w gramach; bez niej przyjmujemy sumę składników. */
  yield_g: number | null;
  user_id: string;
  created_at?: string;
}

export type NewRecipe = {
  name: string;
  category: RecipeCategory;
  products: string[];
  description: string;
  ingredients?: RecipeIngredient[] | null;
  yield_g?: number | null;
};

export interface Product {
  id: string;
  name: string;
  user_id: string;
  created_at?: string;
}

export type RecipeInsert = Omit<Recipe, "id" | "created_at">;
