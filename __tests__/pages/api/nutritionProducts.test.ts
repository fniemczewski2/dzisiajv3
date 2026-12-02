// __tests__/pages/api/nutritionProducts.test.ts
//
// Proxy do Open Food Facts: nie przyjmuje fraz krótszych niż trzy znaki ani kodu kreskowego spoza
// formatu, odpytuje bazę z nagłówkiem User-Agent (wymóg OFF) i zwraca przeliczone wartości.

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

const h = vi.hoisted(() => ({
  calls: [] as { url: string; init?: RequestInit }[],
  response: { ok: true, status: 200, json: async () => ({}) } as {
    ok: boolean;
    status: number;
    json: () => Promise<unknown>;
  },
  limitOk: true,
}));

vi.mock("@/lib/server/apiGuards", () => ({
  allowMethods: () => true,
  requireUser: async () => ({ supabase: {}, user: { id: "u1" } }),
}));
vi.mock("@/lib/server/rateLimit", () => ({ enforceRateLimit: async () => h.limitOk }));
vi.mock("@/lib/server/fetchWithTimeout", () => ({
  fetchWithTimeout: async (url: string, init?: RequestInit) => {
    h.calls.push({ url, init });
    return h.response as unknown as Response;
  },
}));

import handler from "@/pages/api/nutrition/products";

function call(query: Record<string, string>) {
  const res = {
    statusCode: 200,
    payload: {} as Record<string, unknown>,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: Record<string, unknown>) {
      this.payload = data;
      return this;
    },
    setHeader() {},
  };
  return {
    req: { method: "GET", query } as unknown as NextApiRequest,
    res: res as unknown as NextApiResponse & typeof res,
  };
}

const offProduct = {
  code: "5900512345678",
  product_name: "Twaróg półtłusty",
  nutriments: { "energy-kcal_100g": 133, proteins_100g: 19, carbohydrates_100g: 3.5, calcium_100g: 0.09 },
};

beforeEach(() => {
  h.calls = [];
  h.limitOk = true;
  h.response = { ok: true, status: 200, json: async () => ({ products: [offProduct] }) };
});

describe("/api/nutrition/products", () => {
  it("odrzuca zbyt krótką frazę i nie pyta bazy", async () => {
    const { req, res } = call({ q: "se" });
    await handler(req, res);
    expect(res.statusCode).toBe(400);
    expect(h.calls).toHaveLength(0);
  });

  it("odrzuca kod kreskowy spoza formatu", async () => {
    const { req, res } = call({ barcode: "abc" });
    await handler(req, res);
    expect(res.statusCode).toBe(400);
  });

  it("wysyła nagłówek User-Agent wymagany przez OFF", async () => {
    const { req, res } = call({ q: "twaróg" });
    await handler(req, res);
    const headers = h.calls[0]?.init?.headers as Record<string, string>;
    expect(headers["User-Agent"]).toContain("DzisiajFun");
  });

  it("zwraca przeliczone wartości produktów", async () => {
    const { req, res } = call({ q: "twaróg" });
    await handler(req, res);
    const products = res.payload.products as { calcium_mg: number }[];
    expect(products[0].calcium_mg).toBe(90);
  });

  it("odczyt po kodzie zwraca kod z zapytania", async () => {
    h.response = { ok: true, status: 200, json: async () => ({ product: offProduct }) };
    const { req, res } = call({ barcode: "05900512345678" });
    await handler(req, res);
    const products = res.payload.products as { barcode: string }[];
    expect(products[0].barcode).toBe("05900512345678");
  });

  it("brak produktu o podanym kodzie to 404, nie pusta lista", async () => {
    h.response = { ok: true, status: 200, json: async () => ({ status: 0 }) };
    const { req, res } = call({ barcode: "5900512345678" });
    await handler(req, res);
    expect(res.statusCode).toBe(404);
  });
});
