// pages/api/nutrition/products.ts
//
// Wyszukiwarka produktów spożywczych: proxy do Open Food Facts.
//
//   GET ?q=<fraza>     → do dziesięciu produktów pasujących do frazy
//   GET ?barcode=<ean> → jeden produkt po kodzie kreskowym
//
// Proxy, a nie zapytanie z przeglądarki: OFF nie jest w CSP, prosi o nagłówek User-Agent z kontaktem,
// a limit zapytań (RATE_LIMITS.foodProducts) ma obowiązywać per użytkownik, nie per urządzenie.
// Endpoint niczego nie zapisuje – produkt trafia do bazy dopiero, gdy użytkownik go wybierze.

import type { NextApiRequest, NextApiResponse } from "next";
import { allowMethods, requireUser } from "@/lib/server/apiGuards";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { fetchWithTimeout } from "@/lib/server/fetchWithTimeout";
import { OFF_FIELDS, toProductCandidate, toProductCandidates, type OffProduct } from "@/lib/nutrition/openFoodFacts";

const OFF_BASE = "https://world.openfoodfacts.org";
/** OFF wymaga nazwy aplikacji i kontaktu – inaczej odpowiada 403. */
const USER_AGENT = "DzisiajFun/1.0 (https://www.dzisiaj.fun)";
const TIMEOUT_MS = 8_000;
const MAX_RESULTS = 10;

function searchUrl(query: string): string {
  const url = new URL(`${OFF_BASE}/cgi/search.pl`);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", String(MAX_RESULTS));
  url.searchParams.set("fields", OFF_FIELDS);
  return url.toString();
}

function barcodeUrl(barcode: string): string {
  return `${OFF_BASE}/api/v2/product/${barcode}.json?fields=${encodeURIComponent(OFF_FIELDS)}`;
}

/** Parametry wyszukiwania; tekst oznacza odrzucenie z tym komunikatem. */
function readQuery(req: NextApiRequest): { barcode: string; query: string } | string {
  const barcode = typeof req.query.barcode === "string" ? req.query.barcode.trim() : "";
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (barcode && !/^\d{6,14}$/.test(barcode)) return "Nieprawidłowy kod kreskowy.";
  if (!barcode && (query.length < 3 || query.length > 100)) return "Podaj nazwę produktu (co najmniej 3 znaki).";
  return { barcode, query };
}

type OffResponse = { products?: OffProduct[]; product?: OffProduct; status?: number };

/** Odpowiedź Open Food Facts albo null, gdy błąd został już odesłany. */
async function fetchProducts(
  barcode: string | undefined,
  query: string | undefined,
  res: NextApiResponse
): Promise<OffResponse | null> {
  const response = await fetchWithTimeout(
    barcode ? barcodeUrl(barcode) : searchUrl(query as string),
    { headers: { Accept: "application/json", "User-Agent": USER_AGENT } },
    TIMEOUT_MS
  );
  if (response.ok) return (await response.json()) as OffResponse;

  const missing = response.status === 404;
  res.status(missing ? 404 : 502).json({
    error: missing ? "Nie znaleziono produktu." : "Baza produktów nie odpowiada.",
  });
  return null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET"])) return;
  const auth = await requireUser(req, res);
  if (!auth) return;
  if (!(await enforceRateLimit(res, "foodProducts", auth.user.id))) return;

  const params = readQuery(req);
  if (typeof params === "string") return res.status(400).json({ error: params });
  const { barcode, query } = params;

  try {
    const data = await fetchProducts(barcode, query, res);
    if (!data) return;

    if (barcode) {
      const candidate = data.product ? toProductCandidate(data.product) : null;
      if (!candidate) return res.status(404).json({ error: "Nie znaleziono produktu o tym kodzie." });
      // Kod z zapytania jest pewniejszy niż pole w odpowiedzi (OFF zwraca czasem wariant bez zer wiodących).
      return res.status(200).json({ products: [{ ...candidate, barcode }] });
    }

    const products = toProductCandidates(data.products ?? [], MAX_RESULTS);
    // Odpowiedź jest taka sama dla wszystkich – ale zawiera frazę użytkownika, więc pamięć tylko prywatna.
    res.setHeader("Cache-Control", "private, max-age=600");
    return res.status(200).json({ products });
  } catch (err) {
    console.error("[nutrition/products]", err instanceof Error ? err.message : "nieznany błąd");
    return res.status(502).json({ error: "Baza produktów nie odpowiada." });
  }
}
