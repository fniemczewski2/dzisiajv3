// __tests__/hooks/db/useFoodProducts.test.ts
//
// Przygotowanie wiersza produktu: puste pole etykiety ma trafić do bazy jako null, nie zero –
// zero oznaczałoby „produkt nie zawiera składnika” i zaniżałoby bilans dnia.

import { describe, it, expect } from "vitest";
import { cleanProduct } from "@/hooks/db/useFoodProducts";
import type { NewFoodProduct } from "@/types/meals";

const base: NewFoodProduct = {
  name: "  Twaróg półtłusty  ",
  brand: "  Marka  ",
  barcode: "",
  source: "label",
  basis: "solid",
  kcal: 133,
  protein_g: 19,
};

describe("cleanProduct", () => {
  it("przycina nazwę i markę, pusty kod zapisuje jako null", () => {
    const row = cleanProduct(base);
    expect(row.name).toBe("Twaróg półtłusty");
    expect(row.brand).toBe("Marka");
    expect(row.barcode).toBeNull();
  });

  it("nieuzupełnione wartości to null, nie zero", () => {
    const row = cleanProduct(base);
    expect(row.kcal).toBe(133);
    expect(row.iron_mg).toBeNull();
    expect(row.sodium_mg).toBeNull();
  });

  it("odrzuca wartości ujemne i nieliczbowe", () => {
    const row = cleanProduct({ ...base, fat_g: -3, fiber_g: Number.NaN });
    expect(row.fat_g).toBeNull();
    expect(row.fiber_g).toBeNull();
  });
});
