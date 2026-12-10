// lib/nutrition/openFoodFacts.ts
//
// Przeliczenie wpisu z Open Food Facts na produkt w naszym formacie (wartości na 100 g albo 100 ml).
//
// OFF podaje wszystkie składniki w gramach na 100 g (pole `<składnik>_100g`), także mikroelementy –
// stąd mnożniki: g → mg (×1000) i g → µg (×1 000 000). Energia ma osobne pole `energy-kcal_100g`.
// Dane są społecznościowe i bywają niepełne: brak wartości zapisujemy jako null, nigdy jako zero,
// bo zero zaniżałoby bilans dnia.

import type { ProductBasis, ProductCandidate } from "@/types/meals";

/** Pola, o które prosimy OFF – im krótsza lista, tym mniejsza odpowiedź. */
export const OFF_FIELDS = [
  "code",
  "product_name",
  "product_name_pl",
  "brands",
  "quantity",
  "serving_quantity",
  "nutriments",
].join(",");

type Nutriments = Record<string, unknown>;

export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_pl?: string;
  brands?: string;
  quantity?: string;
  nutriments?: Nutriments;
}

function num(nutriments: Nutriments, key: string): number | null {
  const value = nutriments[key];
  const parsed = typeof value === "string" ? Number(value) : value;
  // Bez zaokrąglenia: mikroelementy OFF podaje w gramach (B12 rzędu 4e-7 g), więc zaokrąglenie
  // przed przeliczeniem jednostki wyzerowałoby wartość. Zaokrągla dopiero `scale`.
  if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

/** Przeliczenie jednostki z zaokrągleniem do dwóch miejsc (dalej liczymy na 100 g, więc to wystarcza). */
function scale(value: number | null, factor: number): number | null {
  if (value === null) return null;
  return Math.round(value * factor * 100) / 100;
}

/** Sól z etykiety zamiast sodu: 1 g soli = 400 mg sodu (NaCl, masa molowa 58,44). */
export function sodiumFromSalt(saltG: number): number {
  return Math.round(saltG * 400);
}

/** Napój poznajemy po jednostce w polu `quantity` – wtedy wartości dotyczą 100 ml. */
function basisOf(product: OffProduct): ProductBasis {
  return /\d\s*(ml|l)\b/i.test(product.quantity ?? "") ? "liquid" : "solid";
}

/** Wpis OFF → kandydat na produkt; null, gdy brak nazwy albo energii (taki wpis nic nie wnosi). */
export function toProductCandidate(product: OffProduct): ProductCandidate | null {
  const name = (product.product_name_pl || product.product_name || "").trim();
  if (!name) return null;
  const n = (product.nutriments ?? {}) as Nutriments;

  const kcal = num(n, "energy-kcal_100g");
  const salt = num(n, "salt_100g");
  const sodium = num(n, "sodium_100g");
  // Sód bywa pusty, a sól podana – wtedy przeliczamy, bo norma dotyczy sodu.
  let sodiumMg: number | null = null;
  if (sodium !== null) sodiumMg = scale(sodium, 1000);
  else if (salt !== null) sodiumMg = sodiumFromSalt(salt);

  const candidate: ProductCandidate = {
    name: name.slice(0, 120),
    brand: (product.brands ?? "").split(",")[0]?.trim().slice(0, 80) || null,
    barcode: typeof product.code === "string" && /^\d{6,14}$/.test(product.code) ? product.code : null,
    basis: basisOf(product),
    kcal: scale(kcal, 1),
    protein_g: scale(num(n, "proteins_100g"), 1),
    carbs_g: scale(num(n, "carbohydrates_100g"), 1),
    sugars_g: scale(num(n, "sugars_100g"), 1),
    fat_g: scale(num(n, "fat_100g"), 1),
    saturated_fat_g: scale(num(n, "saturated-fat_100g"), 1),
    fiber_g: scale(num(n, "fiber_100g"), 1),
    sodium_mg: sodiumMg,
    iron_mg: scale(num(n, "iron_100g"), 1000),
    calcium_mg: scale(num(n, "calcium_100g"), 1000),
    magnesium_mg: scale(num(n, "magnesium_100g"), 1000),
    zinc_mg: scale(num(n, "zinc_100g"), 1000),
    vitamin_d_ug: scale(num(n, "vitamin-d_100g"), 1_000_000),
    vitamin_b12_ug: scale(num(n, "vitamin-b12_100g"), 1_000_000),
    folate_ug: scale(num(n, "vitamin-b9_100g") ?? num(n, "folates_100g"), 1_000_000),
  };

  if (candidate.kcal === null && candidate.protein_g === null && candidate.carbs_g === null) return null;
  return candidate;
}

/** Lista wyników wyszukiwania; wpisy bez nazwy lub bez wartości odrzucamy. */
export function toProductCandidates(products: readonly OffProduct[], limit = 10): ProductCandidate[] {
  const out: ProductCandidate[] = [];
  for (const product of products) {
    const candidate = toProductCandidate(product);
    if (candidate) out.push(candidate);
    if (out.length >= limit) break;
  }
  return out;
}
