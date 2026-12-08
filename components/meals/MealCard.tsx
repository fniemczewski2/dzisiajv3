// components/meals/MealCard.tsx
//
// Jeden posiłek dnia: pozycje z ilością, suma kalorii i dodawanie produktu.
// Ilość zmienia się w miejscu (zapis po opuszczeniu pola), bo to najczęstsza poprawka.

import React, { useId, useState } from "react";
import { DeleteButton, SecondaryFullButton } from "@/components/ui/CommonButtons";
import { PlusCircleIcon } from "lucide-react";
import ProductPicker from "./ProductPicker";
import {
  MEAL_SLOT_LABELS,
  type FoodProduct,
  type Meal,
  type MealItem,
  type NewFoodProduct,
  type ProductCandidate,
} from "@/types/meals";
import type { Recipe } from "@/types/recipes";

interface Props {
  meal: Meal;
  products: readonly FoodProduct[];
  recipes: readonly Recipe[];
  byId: ReadonlyMap<string, FoodProduct>;
  /** Kalorie przepisów na 100 g gotowej potrawy – do podsumowania pozycji. */
  recipeKcal: ReadonlyMap<string, number>;
  searching?: boolean;
  loading?: boolean;
  onSearchExternal: (input: { query?: string; barcode?: string }) => Promise<ProductCandidate[]>;
  onSaveCandidate: (candidate: ProductCandidate) => Promise<FoodProduct | undefined>;
  onCreateProduct: (product: NewFoodProduct) => Promise<FoodProduct | undefined>;
  onAddItem: (product: FoodProduct, amountG: number) => void;
  onAddRecipe: (recipe: Recipe, amountG: number) => void;
  onChangeAmount: (itemId: string, amountG: number) => void;
  onDeleteItem: (itemId: string) => void;
  onDeleteMeal: () => void;
}

/** Kalorie pozycji; null, gdy produktu nie ma już w katalogu albo nie podano energii. */
function itemKcal(
  item: MealItem,
  byId: ReadonlyMap<string, FoodProduct>,
  recipeKcal: ReadonlyMap<string, number>
): number | null {
  const per100 = item.recipe_id ? recipeKcal.get(item.recipe_id) : byId.get(item.product_id ?? "")?.kcal;
  if (typeof per100 !== "number") return null;
  return Math.round((per100 * item.amount_g) / 100);
}

export default function MealCard({
  meal,
  products,
  recipes,
  byId,
  recipeKcal,
  searching,
  loading,
  onSearchExternal,
  onSaveCandidate,
  onCreateProduct,
  onAddItem,
  onAddRecipe,
  onChangeAmount,
  onDeleteItem,
  onDeleteMeal,
}: Readonly<Props>) {
  const id = useId();
  const [picking, setPicking] = useState(false);

  const total = meal.items.reduce((sum, item) => sum + (itemKcal(item, byId, recipeKcal) ?? 0), 0);

  return (
    <section className="card space-y-3 p-4" aria-labelledby={`${id}-title`}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`${id}-title`} className="section-title">
          {MEAL_SLOT_LABELS[meal.slot]}
          {meal.name && <span className="text-text-secondary"> · {meal.name}</span>}
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-secondary tabular-nums">{total} kcal</span>
          <DeleteButton small onClick={onDeleteMeal} ariaLabel={`Usuń posiłek: ${MEAL_SLOT_LABELS[meal.slot]}`} />
        </div>
      </div>

      {meal.items.length === 0 && <p className="text-sm text-text-secondary">Brak pozycji.</p>}

      {meal.items.length > 0 && (
        <ul className="divide-y divide-line">
          {meal.items.map((item) => {
            const kcal = itemKcal(item, byId, recipeKcal);
            const unknown = item.product_id !== null && !byId.has(item.product_id);
            return (
              <li key={item.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate text-sm text-text">
                  {item.product_name}
                  {item.recipe_id && <span className="text-text-muted"> · porcja</span>}
                  {unknown && <span className="text-text-muted"> · produkt usunięty z katalogu</span>}
                </span>
                <label className="sr-only" htmlFor={`${id}-amount-${item.id}`}>
                  Ilość: {item.product_name}
                </label>
                <input
                  id={`${id}-amount-${item.id}`}
                  className="input-field w-20 py-1 text-right tabular-nums"
                  inputMode="numeric"
                  defaultValue={item.amount_g}
                  onBlur={(e) => {
                    const next = Number(e.target.value.replace(",", "."));
                    if (next !== item.amount_g) onChangeAmount(item.id, next);
                  }}
                />
                <span className="w-16 text-right text-sm text-text-secondary tabular-nums">
                  {kcal === null ? "brak" : `${kcal} kcal`}
                </span>
                <DeleteButton small onClick={() => onDeleteItem(item.id)} ariaLabel={`Usuń: ${item.product_name}`} />
              </li>
            );
          })}
        </ul>
      )}

      {picking ? (
        <ProductPicker
          products={products}
          recipes={recipes}
          searching={searching}
          loading={loading}
          onSearchExternal={onSearchExternal}
          onSaveCandidate={onSaveCandidate}
          onCreateProduct={onCreateProduct}
          onPick={(product, amountG) => {
            onAddItem(product, amountG);
            setPicking(false);
          }}
          onPickRecipe={(recipe, amountG) => {
            onAddRecipe(recipe, amountG);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : (
        <SecondaryFullButton Icon={PlusCircleIcon} onClick={() => setPicking(true)}>
          Dodaj produkt
        </SecondaryFullButton>
      )}
    </section>
  );
}
