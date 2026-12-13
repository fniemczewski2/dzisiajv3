// __tests__/config/apiRateLimits.test.ts
//
// Każdy endpoint publiczny albo kosztowny ma limit zapytań. Test pilnuje, żeby nowy plik w pages/api
// nie trafił do repozytorium bez limitu – pomyłka widoczna dopiero przy nadużyciu.

import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const API = join(ROOT, "pages", "api");

/** Sposoby, w jakie plik może być objęty limitem: wprost albo przez wspólny helper. */
const COVERED = [
  "enforceRateLimit",
  "rateLimit(",
  // Helpery, które limit nakładają u siebie (sprawdzone osobnymi testami).
  "loadMailContext",
  "startMailOAuth",
  "handleMailOAuthCallback",
  "startVaultOAuth",
  "handleVaultCallback",
  "handleOAuthCallback",
  // Zadania cron: chronione sekretem, wywoływane przez harmonogram.
  "verifyCronRequest",
];

function apiFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return apiFiles(full);
    return name.endsWith(".ts") ? [full] : [];
  });
}

describe("limity zapytań w pages/api", () => {
  it("każdy endpoint jest objęty limitem wprost albo przez wspólny helper", () => {
    const withoutLimit = apiFiles(API)
      .filter((file) => {
        const source = readFileSync(file, "utf8");
        return !COVERED.some((marker) => source.includes(marker));
      })
      .map((file) => file.slice(ROOT.length + 1));

    expect(withoutLimit).toEqual([]);
  });
});
