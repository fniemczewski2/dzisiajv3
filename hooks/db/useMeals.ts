// hooks/db/useMeals.ts
//
// Posiłki jednego dnia wraz z pozycjami. Sum nie zapisujemy – liczymy je z pozycji i wartości
// produktów (lib/nutrition/intake.ts), więc poprawka produktu naprawia całą historię.
//
// Pozycje pobieramy osobnym zapytaniem zamiast zagnieżdżonego selecta: listy kolumn z lib/db/columns.ts
// obowiązują wtedy obie tabele, a pusty dzień kosztuje jedno zapytanie.

import { useCallback, useMemo, useRef } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { useQueryState } from "@/hooks/useQueryState";
import { isAbortError } from "@/lib/abortUtils";
import { NotSignedInError } from "@/lib/errors";
import { cols } from "@/lib/db/columns";
import { MEAL_SLOTS, type Meal, type MealItem, type MealSlot, type NewMealItem } from "@/types/meals";

/** Stała pusta lista – stabilna tożsamość dla useQueryState. */
const EMPTY: Meal[] = [];

type MealRow = { id: string; user_id: string; date: string; slot: string; name: string | null; note: string | null };
type ItemRow = {
  id: string;
  meal_id: string;
  product_id: string | null;
  recipe_id: string | null;
  product_name: string;
  amount_g: number | string;
};

const slotOf = (value: string): MealSlot =>
  (MEAL_SLOTS as readonly string[]).includes(value) ? (value as MealSlot) : "snack";

/** Kolejność listy dnia: pory posiłków, w obrębie pory kolejność dodania. */
function sortMeals(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot));
}

export function useMeals(date: string) {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const withRetry = useRetry();
  const rollbackRef = useRef<Meal[]>([]);

  const fetchMeals = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<Meal[]> => {
      if (!userId) return [];
      try {
        const { data: mealRows, error } = await withRetry(
          () =>
            supabase
              .from("meals")
              .select(cols("meals"))
              .eq("user_id", userId)
              .eq("date", date)
              .order("created_at", { ascending: true })
              .abortSignal(signal),
          signal
        );
        if (error) throw error;

        const meals = ((mealRows ?? []) as unknown as MealRow[]).map<Meal>((row) => ({
          id: row.id,
          user_id: row.user_id,
          date: row.date,
          slot: slotOf(row.slot),
          name: row.name,
          note: row.note,
          items: [],
        }));
        if (meals.length === 0) return meals;

        const { data: itemRows, error: itemsError } = await withRetry(
          () =>
            supabase
              .from("meal_items")
              .select(cols("meal_items"))
              .in(
                "meal_id",
                meals.map((meal) => meal.id)
              )
              .order("created_at", { ascending: true })
              .abortSignal(signal),
          signal
        );
        if (itemsError) throw itemsError;

        const byMeal = new Map<string, MealItem[]>();
        for (const row of (itemRows ?? []) as unknown as ItemRow[]) {
          const item: MealItem = {
            id: row.id,
            meal_id: row.meal_id,
            product_id: row.product_id,
            recipe_id: row.recipe_id ?? null,
            product_name: row.product_name,
            amount_g: Number(row.amount_g) || 0,
          };
          const list = byMeal.get(row.meal_id);
          if (list) list.push(item);
          else byMeal.set(row.meal_id, [item]);
        }
        return sortMeals(meals.map((meal) => ({ ...meal, items: byMeal.get(meal.id) ?? [] })));
      } catch (err) {
        if (!isAbortError(err)) toast.error("Błąd pobierania posiłków.", { cause: err });
        throw err;
      }
    },
    [supabase, userId, date, toast, withRetry]
  );

  const {
    data: meals,
    setData: setMeals,
    fetching,
    refetch,
  } = useQueryState<Meal[]>({
    queryKey: ["meals", userId ?? null, date],
    queryFn: fetchMeals,
    initial: EMPTY,
    enabled: Boolean(userId),
  });

  const addMeal = useCallback(
    async (slot: MealSlot, name?: string): Promise<Meal | undefined> => {
      if (!userId) throw new NotSignedInError();
      const tempId = `temp-${Date.now()}`;
      const optimistic: Meal = {
        id: tempId,
        user_id: userId,
        date,
        slot,
        name: name?.trim() || null,
        note: null,
        items: [],
      };
      setMeals((prev) => {
        rollbackRef.current = prev;
        return sortMeals([...prev, optimistic]);
      });
      try {
        const { data, error } = await withRetry(() =>
          supabase
            .from("meals")
            .insert({ user_id: userId, date, slot, name: optimistic.name })
            .select(cols("meals"))
            .single()
        );
        if (error) throw error;
        const row = data as unknown as MealRow;
        const created: Meal = { ...optimistic, id: row.id, slot: slotOf(row.slot), name: row.name, note: row.note };
        setMeals((prev) => prev.map((meal) => (meal.id === tempId ? created : meal)));
        return created;
      } catch (error) {
        setMeals(rollbackRef.current);
        toast.error("Błąd dodawania posiłku.", { cause: error });
        return undefined;
      }
    },
    [supabase, userId, date, toast, withRetry, setMeals]
  );

  const deleteMeal = useCallback(
    async (mealId: string): Promise<boolean> => {
      if (!userId) throw new NotSignedInError();
      const ok = await toast.confirm("Czy chcesz usunąć posiłek wraz z pozycjami?");
      if (!ok) return false;
      setMeals((prev) => {
        rollbackRef.current = prev;
        return prev.filter((meal) => meal.id !== mealId);
      });
      try {
        // Pozycje znikają kaskadą (meal_items.meal_id → on delete cascade).
        const { error } = await withRetry(() => supabase.from("meals").delete().eq("id", mealId));
        if (error) throw error;
        toast.success("Usunięto posiłek");
        return true;
      } catch (error) {
        setMeals(rollbackRef.current);
        toast.error("Błąd usuwania posiłku.", { cause: error });
        return false;
      }
    },
    [supabase, userId, toast, withRetry, setMeals]
  );

  const addItem = useCallback(
    async (item: NewMealItem): Promise<boolean> => {
      if (!userId) throw new NotSignedInError();
      const amount = Math.round(Number(item.amount_g));
      if (!Number.isFinite(amount) || amount <= 0) {
        toast.info("Podaj ilość większą od zera.");
        return false;
      }
      const tempId = `temp-${Date.now()}`;
      const optimistic: MealItem = { ...item, recipe_id: item.recipe_id ?? null, id: tempId, amount_g: amount };
      setMeals((prev) => {
        rollbackRef.current = prev;
        return prev.map((meal) => (meal.id === item.meal_id ? { ...meal, items: [...meal.items, optimistic] } : meal));
      });
      try {
        const { data, error } = await withRetry(() =>
          supabase
            .from("meal_items")
            .insert({
              user_id: userId,
              meal_id: item.meal_id,
              product_id: item.product_id,
              recipe_id: item.recipe_id ?? null,
              product_name: item.product_name.slice(0, 120),
              amount_g: amount,
            })
            .select(cols("meal_items"))
            .single()
        );
        if (error) throw error;
        const row = data as unknown as ItemRow;
        setMeals((prev) =>
          prev.map((meal) =>
            meal.id === item.meal_id
              ? { ...meal, items: meal.items.map((it) => (it.id === tempId ? { ...optimistic, id: row.id } : it)) }
              : meal
          )
        );
        return true;
      } catch (error) {
        setMeals(rollbackRef.current);
        toast.error("Błąd dodawania pozycji.", { cause: error });
        return false;
      }
    },
    [supabase, userId, toast, withRetry, setMeals]
  );

  const setItemAmount = useCallback(
    async (itemId: string, amountG: number): Promise<boolean> => {
      if (!userId) throw new NotSignedInError();
      const amount = Math.round(Number(amountG));
      if (!Number.isFinite(amount) || amount <= 0) {
        toast.info("Podaj ilość większą od zera.");
        return false;
      }
      setMeals((prev) => {
        rollbackRef.current = prev;
        return prev.map((meal) => ({
          ...meal,
          items: meal.items.map((item) => (item.id === itemId ? { ...item, amount_g: amount } : item)),
        }));
      });
      try {
        const { error } = await withRetry(() =>
          supabase.from("meal_items").update({ amount_g: amount }).eq("id", itemId)
        );
        if (error) throw error;
        return true;
      } catch (error) {
        setMeals(rollbackRef.current);
        toast.error("Błąd zapisu ilości.", { cause: error });
        return false;
      }
    },
    [supabase, userId, toast, withRetry, setMeals]
  );

  const deleteItem = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!userId) throw new NotSignedInError();
      setMeals((prev) => {
        rollbackRef.current = prev;
        return prev.map((meal) => ({ ...meal, items: meal.items.filter((item) => item.id !== itemId) }));
      });
      try {
        const { error } = await withRetry(() => supabase.from("meal_items").delete().eq("id", itemId));
        if (error) throw error;
        return true;
      } catch (error) {
        setMeals(rollbackRef.current);
        toast.error("Błąd usuwania pozycji.", { cause: error });
        return false;
      }
    },
    [supabase, userId, toast, withRetry, setMeals]
  );

  /** Wszystkie pozycje dnia – wejście do sumowania spożycia. */
  const items = useMemo(() => meals.flatMap((meal) => meal.items), [meals]);

  return { meals, items, fetching, refetch, addMeal, deleteMeal, addItem, setItemAmount, deleteItem };
}
