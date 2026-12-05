// lib/nutrition/recipeNutrition.ts
//
// Wartości odżywcze przepisu przeliczone na 100 g gotowej potrawy, żeby porcję w dzienniku posiłków
// liczyć tak samo jak produkt.
//
// Podstawa to gramatura składników (recipes.ingredients) i wartości produktów z katalogu
// (food_products). Masa potrawy: `yield_g`, a gdy jej nie podano – suma składników; przy gotowaniu
// odparowuje woda, więc bez podanej masy wartości na 100 g bywają zaniżone.

import { NUTRIENTS, type NutrientKey } from "@/lib/nutrition/nutrients";
import type { ProductNutrients } from "@/lib/nutrition/intake";
import type { FoodProduct } from "@/types/meals";
import type { Recipe, RecipeIngredient } from "@/types/recipes";

export interface RecipeNutrition {
  /** Wartości na 100 g gotowej potrawy. */
  per100g: ProductNutrients;
  /** Masa, z której liczono (gramy). */
  yieldG: number;
  /** Składniki bez dopasowanego produktu – ich wartości pomijamy, więc wynik jest zaniżony. */
  missing: string[];
}

const norm = (value: string) => value.trim().toLocaleLowerCase("pl");

/** Produkt dla składnika: najpierw po identyfikatorze, potem po nazwie (katalog bywa uzupełniany później). */
function productForIngredient(
  ingredient: RecipeIngredient,
  byId: ReadonlyMap<string, FoodProduct>,
  byName: ReadonlyMap<string, FoodProduct>
): FoodProduct | undefined {
  if (ingredient.product_id) {
    const product = byId.get(ingredient.product_id);
    if (product) return product;
  }
  return byName.get(norm(ingredient.name));
}

/**
 * Wartości przepisu na 100 g; null, gdy przepis nie ma gramatury składników
 * albo żaden składnik nie ma odpowiednika w katalogu produktów.
 */
export function recipeNutrition(
  recipe: Pick<Recipe, "ingredients" | "yield_g">,
  products: readonly FoodProduct[]
): RecipeNutrition | null {
  const ingredients = (recipe.ingredients ?? []).filter((item) => Number(item.amount_g) > 0);
  if (ingredients.length === 0) return null;

  const byId = new Map(products.map((product) => [product.id, product]));
  const byName = new Map(products.map((product) => [norm(product.name), product]));

  const totals = {} as Record<NutrientKey, number>;
  const missing: string[] = [];
  let matchedGrams = 0;

  for (const ingredient of ingredients) {
    const product = productForIngredient(ingredient, byId, byName);
    if (!product) {
      missing.push(ingredient.name);
      continue;
    }
    matchedGrams += Number(ingredient.amount_g);
    const factor = Number(ingredient.amount_g) / 100;
    for (const nutrient of NUTRIENTS) {
      const value = product[nutrient.key];
      if (typeof value !== "number") continue;
      totals[nutrient.key] = (totals[nutrient.key] ?? 0) + value * factor;
    }
  }

  if (matchedGrams === 0) return null;

  const summed = ingredients.reduce((sum, item) => sum + Number(item.amount_g), 0);
  const yieldG = Number(recipe.yield_g) > 0 ? Number(recipe.yield_g) : summed;

  const per100g = {} as ProductNutrients;
  for (const nutrient of NUTRIENTS) {
    const total = totals[nutrient.key];
    per100g[nutrient.key] = total === undefined ? null : Math.round(((total * 100) / yieldG) * 100) / 100;
  }

  return { per100g, yieldG, missing };
}
