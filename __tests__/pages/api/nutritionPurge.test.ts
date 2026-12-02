// __tests__/pages/api/nutritionPurge.test.ts
//
// Retencja dziennika posiłków: bez sekretu CRON endpoint nic nie kasuje, a granicą jest dzień
// sprzed MEAL_RETENTION_MONTHS miesięcy (deklaracja z polityki prywatności i DPIA).

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

const h = vi.hoisted(() => ({ authorized: true, deletedBefore: null as string | null }));

vi.mock("@/lib/server/cronAuth", () => ({ verifyCronRequest: () => h.authorized }));
vi.mock("@/lib/server/supabaseAdmin", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      delete: () => ({
        lt: (_column: string, value: string) => {
          h.deletedBefore = value;
          return { select: async () => ({ data: [{ id: "m1" }], error: null }) };
        },
      }),
    }),
  }),
}));

import handler, { retentionCutoff } from "@/pages/api/nutrition/purge";

function call() {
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
  };
  return {
    req: { method: "POST", headers: {} } as NextApiRequest,
    res: res as unknown as NextApiResponse & typeof res,
  };
}

beforeEach(() => {
  h.authorized = true;
  h.deletedBefore = null;
});

describe("/api/nutrition/purge", () => {
  it("bez sekretu CRON zwraca 401 i nic nie kasuje", async () => {
    h.authorized = false;
    const { req, res } = call();
    await handler(req, res);
    expect(res.statusCode).toBe(401);
    expect(h.deletedBefore).toBeNull();
  });

  it("kasuje wpisy starsze niż 24 miesiące", async () => {
    const { req, res } = call();
    await handler(req, res);
    expect(res.payload.deleted).toBe(1);
    expect(h.deletedBefore).toBe(retentionCutoff());
  });

  it("granica cofa się o pełne miesiące", () => {
    expect(retentionCutoff(new Date("2026-11-27T00:00:00Z"), 24)).toBe("2024-11-27");
    expect(retentionCutoff(new Date("2026-01-15T00:00:00Z"), 1)).toBe("2025-12-15");
  });
});
