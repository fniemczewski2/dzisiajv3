// __tests__/pages/api/nutritionProfile.test.ts
//
// Profil żywieniowy to dane zdrowotne: do bazy trafia wyłącznie zaszyfrowana treść, ładunek spoza
// dopuszczalnych zakresów jest odrzucany, a zapis bez aktualnej zgody (art. 9 ust. 2 lit. a RODO) nie przechodzi.

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

const h = vi.hoisted(() => ({ upserts: [] as Record<string, unknown>[] }));

vi.mock("@/lib/server/apiGuards", () => ({
  allowMethods: () => true,
  requireUser: async () => ({ supabase: {}, user: { id: "u1" } }),
}));
vi.mock("@/lib/server/tokenCrypto", () => ({
  encryptToken: (value: string) => `enc:${value}`,
  decryptToken: (value: string) => value.replace(/^enc:/, ""),
}));
vi.mock("@/lib/server/supabaseAdmin", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      upsert: async (row: Record<string, unknown>) => {
        h.upserts.push(row);
        return { error: null };
      },
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      delete: () => ({ eq: async () => ({ error: null }) }),
    }),
  }),
}));

import handler from "@/pages/api/nutrition/profile";
import { NUTRITION_CONSENT_VERSION } from "@/config/constants";

function call(method: string, body?: unknown) {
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
  return { req: { method, body } as NextApiRequest, res: res as unknown as NextApiResponse & typeof res };
}

const valid = {
  consentVersion: NUTRITION_CONSENT_VERSION,
  sex: "male",
  age: 21,
  weightKg: 75,
  heightCm: 180,
  activity: "moderate",
  diet: "vegetarian",
  exclusions: ["laktoza"],
};

beforeEach(() => {
  h.upserts = [];
});

describe("/api/nutrition/profile", () => {
  it("zapisuje profil wyłącznie w postaci zaszyfrowanej", async () => {
    const { req, res } = call("PUT", valid);
    await handler(req, res);
    expect(res.statusCode).toBe(200);
    const row = h.upserts[0];
    expect(String(row.profile_encrypted)).toMatch(/^enc:/);
    // Żadne pole profilu nie trafia do osobnej kolumny.
    expect(Object.keys(row)).toEqual(["user_id", "profile_encrypted", "consent_version", "consent_at", "updated_at"]);
  });

  it("odrzuca wiek i masę poza zakresem", async () => {
    for (const bad of [
      { ...valid, age: 5 },
      { ...valid, weightKg: 500 },
      { ...valid, diet: "paleo" },
    ]) {
      const { req, res } = call("PUT", bad);
      await handler(req, res);
      expect(res.statusCode).toBe(400);
    }
    expect(h.upserts).toHaveLength(0);
  });

  it("bez aktualnej zgody nie zapisuje niczego", async () => {
    for (const bad of [
      { ...valid, consentVersion: undefined },
      { ...valid, consentVersion: "2020-01-01" },
    ]) {
      const { req, res } = call("PUT", bad);
      await handler(req, res);
      expect(res.statusCode).toBe(403);
    }
    expect(h.upserts).toHaveLength(0);
  });

  it("brak profilu zwraca null, nie błąd", async () => {
    const { req, res } = call("GET");
    await handler(req, res);
    expect(res.payload).toEqual({
      profile: null,
      consentVersion: null,
      requiredConsent: NUTRITION_CONSENT_VERSION,
    });
  });
});
