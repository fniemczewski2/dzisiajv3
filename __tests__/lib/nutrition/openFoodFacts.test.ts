// __tests__/lib/nutrition/openFoodFacts.test.ts
//
// Open Food Facts podaje mikroelementy w gramach na 100 g, a my liczymy w mg i µg – błąd w mnożniku
// dawałby normy przekroczone tysiąckrotnie, więc przeliczenia pilnuje test.

import { describe, it, expect } from "vitest";
import { sodiumFromSalt, toProductCandidate, toProductCandidates } from "@/lib/nutrition/openFoodFacts";

const base = {
  code: "5900512345678",
  product_name: "Jogurt naturalny",
  brands: "Marka, Druga",
  nutriments: {
    "energy-kcal_100g": 61,
    proteins_100g: 3.5,
    carbohydrates_100g: 4.7,
    fat_100g: 3.2,
    calcium_100g: 0.12,
    "vitamin-b12_100g": 0.00000044,
    salt_100g: 0.1,
  },
};

describe("toProductCandidate", () => {
  it("przelicza gramy na mg i µg", () => {
    const product = toProductCandidate(base);
    expect(product?.calcium_mg).toBe(120);
    expect(product?.vitamin_b12_ug).toBe(0.44);
  });

  it("bierze sód z soli, gdy nie podano sodu", () => {
    expect(toProductCandidate(base)?.sodium_mg).toBe(sodiumFromSalt(0.1));
  });

  it("woli sód podany wprost", () => {
    const product = toProductCandidate({
      ...base,
      nutriments: { ...base.nutriments, sodium_100g: 0.05 },
    });
    expect(product?.sodium_mg).toBe(50);
  });

  it("brak wartości zostaje pusty, nie zerowy", () => {
    const product = toProductCandidate(base);
    expect(product?.iron_mg).toBeNull();
    expect(product?.fiber_g).toBeNull();
  });

  it("odrzuca wpis bez nazwy albo bez wartości", () => {
    expect(toProductCandidate({ ...base, product_name: "" })).toBeNull();
    expect(toProductCandidate({ ...base, nutriments: {} })).toBeNull();
  });

  it("bierze pierwszą markę i rozpoznaje napój po pojemności", () => {
    const product = toProductCandidate({ ...base, quantity: "500 ml" });
    expect(product?.brand).toBe("Marka");
    expect(product?.basis).toBe("liquid");
  });

  it("lista wyników pomija wpisy bez danych i trzyma limit", () => {
    const products = toProductCandidates([base, { product_name: "Bez danych" }, base], 1);
    expect(products).toHaveLength(1);
  });
});
