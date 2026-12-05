// __tests__/lib/nutrition/recipeNutrition.test.ts
//
// Wartości przepisu na 100 g gotowej potrawy: podstawa dodawania porcji do dziennika posiłków.
// Masa potrawy bywa mniejsza niż suma składników (odparowana woda), dlatego liczy się `yield_g`.

import { describe, it, expect } from "vitest";
import { recipeNutrition } from "@/lib/nutrition/recipeNutrition";
import type { FoodProduct } from "@/types/meals";

const product = (over: Partial<FoodProduct>): FoodProduct =>
  ({
    id: "p1",
    user_id: "u1",
    name: "Ryż",
    brand: null,
    barcode: null,
    source: "manual",
    basis: "solid",
    kcal: 350,
    protein_g: 7,
    ...over,
  }) as FoodProduct;

const rice = product({ id: "ryz", name: "Ryż", kcal: 350, protein_g: 7 });
const chicken = product({ id: "kurczak", name: "Kurczak", kcal: 165, protein_g: 31 });

describe("recipeNutrition", () => {
  it("liczy wartości na 100 g sumy składników, gdy nie podano masy potrawy", () => {
    const result = recipeNutrition(
      { ingredients: [{ name: "Ryż", amount_g: 100, product_id: "ryz" }], yield_g: null },
      [rice]
    );
    expect(result?.yieldG).toBe(100);
    expect(result?.per100g.kcal).toBe(350);
  });

  it("masa gotowej potrawy zagęszcza wartości", () => {
    const result = recipeNutrition(
      {
        ingredients: [
          { name: "Ryż", amount_g: 100, product_id: "ryz" },
          { name: "Kurczak", amount_g: 100, product_id: "kurczak" },
        ],
        // 200 g składników, 160 g po ugotowaniu.
        yield_g: 160,
      },
      [rice, chicken]
    );
    expect(result?.yieldG).toBe(160);
    expect(result?.per100g.kcal).toBeCloseTo(((350 + 165) * 100) / 160, 1);
    expect(result?.per100g.protein_g).toBeCloseTo(((7 + 31) * 100) / 160, 1);
  });

  it("dopasowuje składnik po nazwie, gdy nie ma identyfikatora produktu", () => {
    const result = recipeNutrition({ ingredients: [{ name: "ryż", amount_g: 50, product_id: null }], yield_g: null }, [
      rice,
    ]);
    expect(result?.per100g.kcal).toBe(350);
    expect(result?.missing).toEqual([]);
  });

  it("składniki spoza katalogu są pomijane i wymienione", () => {
    const result = recipeNutrition(
      {
        ingredients: [
          { name: "Ryż", amount_g: 100, product_id: "ryz" },
          { name: "Natka", amount_g: 10, product_id: null },
        ],
        yield_g: null,
      },
      [rice]
    );
    expect(result?.missing).toEqual(["Natka"]);
    // Masa dzielnika to nadal 110 g – wartości są zaniżone, nie zawyżone.
    expect(result?.yieldG).toBe(110);
  });

  it("bez gramatury albo bez dopasowanych produktów nie da się policzyć", () => {
    expect(recipeNutrition({ ingredients: null, yield_g: null }, [rice])).toBeNull();
    expect(
      recipeNutrition({ ingredients: [{ name: "X", amount_g: 10, product_id: null }], yield_g: null }, [])
    ).toBeNull();
  });
});
