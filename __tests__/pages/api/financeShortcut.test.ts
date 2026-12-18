// __tests__/pages/api/financeShortcut.test.ts
//
// Apple Pay ze Skrótów iOS: płatność w euro zachowuje kwotę w euro i dostaje równowartość w złotych
// po kursie NBP z dnia operacji. Gdy kursu nie da się pobrać, wydatek nie jest zapisywany.

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

const h = vi.hoisted(() => ({
  inserted: [] as Record<string, unknown>[],
  rateError: false,
}));

vi.mock("@/lib/server/rateLimit", () => ({ enforceRateLimit: async () => true, clientIp: () => "1.1.1.1" }));
vi.mock("@/lib/server/shortcutTokens", () => ({ looksLikeShortcutToken: (t: unknown) => t === "dobry-token" }));
vi.mock("@/lib/server/shortcutAuth", () => ({
  extractShortcutToken: (req: { headers: Record<string, string> }) => req.headers.authorization ?? null,
  resolveShortcutUser: async () => "u1",
}));
vi.mock("@/lib/server/nbp", () => ({
  getEurRate: async () => {
    if (h.rateError) throw new Error("NBP odpowiedział kodem 503.");
    return { rate: 4.5, effectiveDate: "2026-12-15" };
  },
}));
vi.mock("@/lib/server/supabaseAdmin", () => {
  // Atrapa klienta: każde zapytanie kończy się pustą listą, a insert zapisuje wiersz do sprawdzenia.
  const table = () => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      then: (resolve: (v: { data: unknown[] }) => unknown) => resolve({ data: [] }),
      insert: async (row: Record<string, unknown>) => {
        h.inserted.push(row);
        return { error: null };
      },
    };
    return chain;
  };
  return { supabaseAdmin: () => ({ from: () => table() }) };
});

const { default: handler } = await import("@/pages/api/finance/shortcut");

function call(body: unknown) {
  const res = {
    statusCode: 0,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    setHeader: () => undefined,
    end: () => undefined,
  };
  const req = { method: "POST", headers: { authorization: "dobry-token" }, body, query: {} };
  return handler(req as unknown as NextApiRequest, res as unknown as NextApiResponse).then(() => res);
}

beforeEach(() => {
  h.inserted = [];
  h.rateError = false;
});

describe("POST /api/finance/shortcut", () => {
  it("złotówki: kwota i równowartość są takie same", async () => {
    const res = await call({ amount: "19,99 zł", merchant: "Biedronka" });
    expect(res.statusCode).toBe(201);
    expect(h.inserted[0]).toMatchObject({ amount: 19.99, currency: "PLN", amount_pln: 19.99 });
  });

  it("euro: kwota zostaje w euro, równowartość liczona kursem NBP", async () => {
    const res = await call({ amount: 20, currency: "EUR", merchant: "Spotify" });
    expect(res.statusCode).toBe(201);
    expect(h.inserted[0]).toMatchObject({ amount: 20, currency: "EUR", amount_pln: 90 });
    // Formatowanie waluty wstawia spację nierozdzielającą – porównujemy po jej zamianie na zwykłą.
    const message = String((res.body as { message: string }).message).replaceAll(/\s/g, " ");
    expect(message).toContain("20,00 €");
    expect(message).toContain("90,00 zł");
  });

  it("brak kursu NBP: wydatek nie jest zapisywany", async () => {
    h.rateError = true;
    const res = await call({ amount: 20, currency: "EUR", merchant: "Spotify" });
    expect(h.inserted).toHaveLength(0);
    expect(res.statusCode).toBe(500);
  });
});
