// __tests__/pages/api/obsidianLetters.test.ts
//
// Obsidian: pisma (GET / POST / PATCH) tokenem skrótów – wtyczka „Zeszyt – pisma”.

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

type Result = { data: unknown; error: unknown };

const h = vi.hoisted(() => ({
  userId: "u1" as string | null,
  /** Wyniki kolejnych zapytań (po jednym na wywołanie from()). */
  results: [] as Result[],
  calls: [] as { table: string; chain: unknown[][] }[],
}));

vi.mock("@/lib/server/rateLimit", () => ({ enforceRateLimit: async () => true, clientIp: () => "1.1.1.1" }));
vi.mock("@/lib/server/shortcutTokens", () => ({ looksLikeShortcutToken: (t: unknown) => t === "dobry" }));
vi.mock("@/lib/server/shortcutAuth", () => ({
  extractShortcutToken: (req: { headers: Record<string, string> }) => req.headers.authorization ?? null,
  resolveShortcutUser: async () => h.userId,
}));
vi.mock("@/lib/dateUtils", () => ({ getAppDate: () => "2026-12-07" }));
vi.mock("@/lib/server/supabaseAdmin", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      const chain: unknown[][] = [];
      h.calls.push({ table, chain });
      const result = h.results.shift() ?? { data: null, error: null };
      const builder: Record<string, unknown> = new Proxy(
        {},
        {
          get(_t, prop: string) {
            if (prop === "then") return (ok: (r: Result) => unknown) => Promise.resolve(result).then(ok);
            if (prop === "maybeSingle" || prop === "single") return () => Promise.resolve(result);
            return (...args: unknown[]) => {
              chain.push([prop, ...args]);
              return builder;
            };
          },
        }
      );
      return builder;
    },
  }),
}));

import handler from "@/pages/api/obsidian/letters";

function call(body: unknown, method = "POST", token = "dobry", query: Record<string, string> = {}) {
  const req = { method, body, query, headers: { authorization: token } } as unknown as NextApiRequest;
  const res = {
    statusCode: 200,
    payload: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(p: unknown) {
      this.payload = p;
      return this;
    },
    setHeader: vi.fn(),
  };
  return { req, res: res as unknown as NextApiResponse & { statusCode: number; payload: { error?: string } } };
}

beforeEach(() => {
  h.userId = "u1";
  h.results = [];
  h.calls = [];
});

const U = "11111111-1111-4111-8111-111111111111";

describe("/api/obsidian/letters", () => {
  it("zły token: 401 bez zapytań", async () => {
    const { req, res } = call({ category: "UDIP", recipient: "X" }, "POST", "zły");
    await handler(req, res);
    expect(res.statusCode).toBe(401);
    expect(h.calls).toHaveLength(0);
  });

  it("POST dodaje pismo z terminem z art. 57 KPA; sygnaturę nadaje baza", async () => {
    h.userId = U;
    const row = {
      id: "L1",
      category: "UDIP",
      signature: "3.12.2026.U",
      issue_date: "2026-12-07",
      response_date: "2026-12-21",
    };
    h.results = [{ data: row, error: null }];
    const { req, res } = call({ category: "UDIP", recipient: "Prezydent Miasta Poznania", description: "Budżet" });
    await handler(req, res);
    expect(res.statusCode).toBe(201);
    const insert = h.calls[0].chain.find((c) => c[0] === "insert")?.[1] as Record<string, unknown>;
    expect(insert).toMatchObject({
      user_id: U,
      category: "UDIP",
      issue_date: "2026-12-07",
      response_date: "2026-12-21",
    });
    expect(insert).not.toHaveProperty("signature");
    expect((res.payload as { letter: { signature: string } }).letter.signature).toBe("3.12.2026.U");
  });

  it("POST z błędną kategorią: 400 bez zapisu", async () => {
    h.userId = U;
    const { req, res } = call({ category: "Petycja", recipient: "X" });
    await handler(req, res);
    expect(res.statusCode).toBe(400);
    expect(h.calls).toHaveLength(0);
  });

  it("PATCH cudzego albo nieistniejącego pisma: 404", async () => {
    h.userId = U;
    h.results = [{ data: null, error: null }];
    const { req, res } = call({ issue_date: "2026-12-07", recompute: true }, "PATCH", "dobry", { id: U });
    await handler(req, res);
    expect(res.statusCode).toBe(404);
    expect(h.calls[0].chain).toContainEqual(["eq", "user_id", U]);
  });

  it("PATCH przelicza termin od daty złożenia", async () => {
    h.userId = U;
    h.results = [
      { data: { id: U, category: "Skarga", issue_date: "2026-12-01", sent_date: null, term_id: null }, error: null },
      { data: { id: U, category: "Skarga", issue_date: "2026-12-07", response_date: "2027-01-07" }, error: null },
      { data: [], error: null },
    ];
    const { req, res } = call({ sent_date: "2026-12-07", recompute: true }, "PATCH", "dobry", { id: U });
    await handler(req, res);
    expect(res.statusCode).toBe(200);
    const update = h.calls[1].chain.find((c) => c[0] === "update")?.[1];
    expect(update).toEqual({ sent_date: "2026-12-07", response_date: "2027-01-07" });
  });
});
