// hooks/db/useFoodProducts.ts
//
// Katalog produktów użytkownika (tabela food_products) plus wyszukiwanie w Open Food Facts
// przez /api/nutrition/products. Wartości zawsze na 100 g albo 100 ml – przeliczenie ilości
// robi dopiero sumowanie posiłków (lib/nutrition/intake.ts).

import { useCallback, useMemo, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useCrudResource } from "./useCrudResource";
import type { FoodProduct, NewFoodProduct, ProductCandidate } from "@/types/meals";

const MESSAGES = {
  fetchError: "Błąd pobierania produktów.",
  added: "Dodano produkt",
  addError: "Błąd dodawania produktu.",
  edited: "Zaktualizowano produkt",
  editError: "Błąd aktualizacji produktu.",
  deleted: "Usunięto produkt",
  deleteError: "Błąd usuwania produktu.",
  confirmDelete: "Czy chcesz usunąć produkt z katalogu?",
};

/** Pola liczbowe produktu – puste wejście z formularza zapisujemy jako null, nie zero. */
const NUMERIC_FIELDS = [
  "kcal",
  "protein_g",
  "carbs_g",
  "sugars_g",
  "fat_g",
  "saturated_fat_g",
  "fiber_g",
  "sodium_mg",
  "iron_mg",
  "calcium_mg",
  "magnesium_mg",
  "zinc_mg",
  "vitamin_d_ug",
  "vitamin_b12_ug",
  "folate_ug",
] as const;

export function cleanProduct(product: NewFoodProduct): Record<string, unknown> {
  const row: Record<string, unknown> = {
    name: product.name.trim().slice(0, 120),
    brand: product.brand?.trim().slice(0, 80) || null,
    barcode: product.barcode?.trim() || null,
    source: product.source,
    basis: product.basis,
  };
  for (const field of NUMERIC_FIELDS) {
    const value = product[field];
    row[field] = typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
  }
  return row;
}

export function useFoodProducts() {
  const { supabase } = useAuth();
  const { toast } = useToast();
  const [searching, setSearching] = useState(false);

  const crud = useCrudResource<FoodProduct, NewFoodProduct>({
    table: "food_products",
    order: { column: "name", ascending: true },
    insertPosition: "start",
    prepareInsert: (product, userId) => ({ ...cleanProduct(product), user_id: userId }),
    prepareUpdate: (updates) => ({ ...updates, updated_at: new Date().toISOString() }),
    applyServerRowOnEdit: true,
    messages: MESSAGES,
    describeError: (error, action) => {
      const code = (error as { code?: string } | null)?.code;
      // Unikalny indeks (user_id, barcode): ten sam kod kreskowy jest już w katalogu.
      if (code === "23505" && action === "add") return "Produkt o tym kodzie kreskowym już jest w katalogu.";
      return undefined;
    },
  });

  /** Produkt po id – pozycje posiłków trzymają tylko identyfikator i nazwę. */
  const byId = useMemo(() => new Map(crud.items.map((product) => [product.id, product])), [crud.items]);

  /** Nagłówek z tokenem sesji – endpoint sprawdza użytkownika, a nie ciasteczko. */
  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session ? { Authorization: `Bearer ${session.access_token}` } : {};
  }, [supabase]);

  /** Wyszukanie w Open Food Facts; `barcode` ma pierwszeństwo przed frazą. */
  const searchExternal = useCallback(
    async (input: { query?: string; barcode?: string }): Promise<ProductCandidate[]> => {
      const params = input.barcode
        ? `barcode=${encodeURIComponent(input.barcode)}`
        : `q=${encodeURIComponent(input.query ?? "")}`;
      setSearching(true);
      try {
        const response = await fetch(`/api/nutrition/products?${params}`, { headers: await authHeaders() });
        const data = (await response.json()) as { products?: ProductCandidate[]; error?: string };
        if (!response.ok) {
          toast.info(data.error ?? "Nie znaleziono produktu.");
          return [];
        }
        const products = data.products ?? [];
        if (products.length === 0) toast.info("Brak wyników w bazie produktów.");
        return products;
      } catch (error) {
        toast.error("Nie udało się połączyć z bazą produktów.", { cause: error });
        return [];
      } finally {
        setSearching(false);
      }
    },
    [authHeaders, toast]
  );

  /** Zapis znaleziska do katalogu – dopiero wtedy produkt trafia do bazy. */
  const saveCandidate = useCallback(
    (candidate: ProductCandidate) => crud.add({ ...candidate, source: "off" } as NewFoodProduct),
    [crud]
  );

  return {
    products: crud.items,
    byId,
    fetching: crud.fetching,
    loading: crud.loading,
    searching,
    addProduct: crud.add,
    editProduct: crud.patch,
    deleteProduct: crud.remove,
    searchExternal,
    saveCandidate,
    refetch: crud.refetch,
  };
}
