// components/meals/ProductPicker.tsx
//
// Wybór produktu do posiłku: najpierw własny katalog (bez sieci), potem wyszukiwarka Open Food Facts
// przez /api/nutrition/products, a gdy produktu nie ma nigdzie – wpis z etykiety.
//
// Produkt z wyszukiwarki trafia do katalogu dopiero w chwili wyboru: tak samo liczymy historię
// i nie zapisujemy danych, których użytkownik nie potrzebuje.

import React, { useId, useMemo, useState } from "react";
import { PencilLine, Search } from "lucide-react";
import { AddButton, CloseButton, SecondaryFullButton } from "@/components/ui/CommonButtons";
import ProductLabelForm from "./ProductLabelForm";
import type { FoodProduct, NewFoodProduct, ProductCandidate } from "@/types/meals";
import type { Recipe } from "@/types/recipes";
import { recipeNutrition } from "@/lib/nutrition/recipeNutrition";

interface Props {
  products: readonly FoodProduct[];
  /** Przepisy z gramaturą składników – można dodać porcję zamiast pojedynczego produktu. */
  recipes?: readonly Recipe[];
  searching?: boolean;
  loading?: boolean;
  onSearchExternal: (input: { query?: string; barcode?: string }) => Promise<ProductCandidate[]>;
  onSaveCandidate: (candidate: ProductCandidate) => Promise<FoodProduct | undefined>;
  onCreateProduct: (product: NewFoodProduct) => Promise<FoodProduct | undefined>;
  /** Dodanie pozycji do posiłku; produkt jest już w katalogu. */
  onPick: (product: FoodProduct, amountG: number) => void;
  /** Dodanie porcji przepisu (gramatura porcji, nie całej potrawy). */
  onPickRecipe?: (recipe: Recipe, amountG: number) => void;
  onClose: () => void;
}

const DEFAULT_AMOUNT = 100;

export default function ProductPicker({
  products,
  recipes = [],
  searching,
  loading,
  onSearchExternal,
  onSaveCandidate,
  onCreateProduct,
  onPick,
  onPickRecipe,
  onClose,
}: Readonly<Props>) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [amount, setAmount] = useState(String(DEFAULT_AMOUNT));
  const [candidates, setCandidates] = useState<ProductCandidate[]>([]);
  const [labelForm, setLabelForm] = useState(false);

  const amountG = Number(amount.replace(",", "."));
  const amountValid = Number.isFinite(amountG) && amountG > 0;

  /** Przepisy z policzonymi wartościami – bez gramatury składników nie ma czego dodać. */
  const cookable = useMemo(() => {
    if (!onPickRecipe) return [];
    const phrase = query.trim().toLowerCase();
    return recipes
      .map((recipe) => ({ recipe, nutrition: recipeNutrition(recipe, products) }))
      .filter(
        (entry): entry is { recipe: Recipe; nutrition: NonNullable<ReturnType<typeof recipeNutrition>> } =>
          entry.nutrition !== null && (!phrase || entry.recipe.name.toLowerCase().includes(phrase))
      )
      .slice(0, 6);
  }, [recipes, products, query, onPickRecipe]);

  const own = useMemo(() => {
    const phrase = query.trim().toLowerCase();
    const list = phrase
      ? products.filter((p) => `${p.name} ${p.brand ?? ""}`.toLowerCase().includes(phrase))
      : products;
    return list.slice(0, 8);
  }, [products, query]);

  const search = async () => {
    const phrase = query.trim();
    const barcode = /^\d{6,14}$/.test(phrase) ? phrase : undefined;
    setCandidates(await onSearchExternal(barcode ? { barcode } : { query: phrase }));
  };

  const pickCandidate = async (candidate: ProductCandidate) => {
    const saved = await onSaveCandidate(candidate);
    if (saved && amountValid) onPick(saved, amountG);
  };

  const createFromLabel = async (product: NewFoodProduct) => {
    const saved = await onCreateProduct(product);
    if (!saved) return;
    setLabelForm(false);
    if (amountValid) onPick(saved, amountG);
  };

  if (labelForm) {
    return (
      <div className="rounded-lg border border-line bg-surface p-3">
        <ProductLabelForm
          loading={loading}
          onSave={(p) => void createFromLabel(p)}
          onClose={() => setLabelForm(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor={`${id}-query`} className="form-label">
            Produkt lub kod kreskowy:
          </label>
          <input
            id={`${id}-query`}
            className="input-field"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void search();
            }}
          />
        </div>
        <div className="sm:w-28">
          <label htmlFor={`${id}-amount`} className="form-label">
            Ilość (g/ml):
          </label>
          <input
            id={`${id}-amount`}
            className="input-field tabular-nums"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
      </div>

      {own.length > 0 && (
        <ul className="divide-y divide-line">
          {own.map((product) => (
            <li key={product.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className="min-w-0 text-sm text-text">
                {product.name}
                {product.brand && <span className="text-text-muted"> · {product.brand}</span>}
                {typeof product.kcal === "number" && (
                  <span className="text-text-muted tabular-nums"> · {product.kcal} kcal/100</span>
                )}
              </span>
              <AddButton
                small
                disabled={!amountValid}
                ariaLabel={`Dodaj: ${product.name}`}
                onClick={() => onPick(product, amountG)}
              />
            </li>
          ))}
        </ul>
      )}

      {cookable.length > 0 && (
        <div>
          <h4 className="form-label">Przepisy:</h4>
          <ul className="divide-y divide-line">
            {cookable.map(({ recipe, nutrition }) => (
              <li key={recipe.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 text-sm text-text">
                  {recipe.name}
                  {typeof nutrition.per100g.kcal === "number" && (
                    <span className="text-text-muted tabular-nums"> · {nutrition.per100g.kcal} kcal/100 g</span>
                  )}
                  {nutrition.missing.length > 0 && (
                    <span className="text-text-muted"> · bez {nutrition.missing.length} składników</span>
                  )}
                </span>
                <AddButton
                  small
                  disabled={!amountValid}
                  ariaLabel={`Dodaj porcję: ${recipe.name}`}
                  onClick={() => onPickRecipe?.(recipe, amountG)}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {candidates.length > 0 && (
        <div>
          <h4 className="form-label">Baza produktów (Open Food Facts):</h4>
          <ul className="divide-y divide-line">
            {candidates.map((candidate) => (
              <li
                key={`${candidate.barcode ?? candidate.name}`}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span className="min-w-0 text-sm text-text">
                  {candidate.name}
                  {candidate.brand && <span className="text-text-muted"> · {candidate.brand}</span>}
                  {typeof candidate.kcal === "number" && (
                    <span className="text-text-muted tabular-nums"> · {candidate.kcal} kcal/100</span>
                  )}
                </span>
                <AddButton
                  small
                  disabled={!amountValid || loading}
                  ariaLabel={`Zapisz i dodaj: ${candidate.name}`}
                  onClick={() => void pickCandidate(candidate)}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-3 md:flex-row md:justify-end">
        <SecondaryFullButton
          Icon={Search}
          onClick={() => void search()}
          disabled={searching || query.trim().length < 3}
          ariaBusy={searching}
        >
          {searching ? "Szukam…" : "Szukaj w bazie"}
        </SecondaryFullButton>
        <SecondaryFullButton Icon={PencilLine} onClick={() => setLabelForm(true)}>
          Wpisz z etykiety
        </SecondaryFullButton>
        <CloseButton onClick={onClose} />
      </div>
    </div>
  );
}
