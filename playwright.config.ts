// playwright.config.ts
//
// Testy e2e: uruchamiają zbudowaną aplikację i sprawdzają ścieżki, których testy jednostkowe nie obejmują
// (routing między stronami, service worker, tryb offline). Logowanie przez Google nie jest testowane –
// wymagałoby konta u zewnętrznego dostawcy; testy obejmują stan niezalogowany i strony publiczne.

import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL,
    locale: "pl-PL",
    timezoneId: "Europe/Warsaw",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // PWA jest używana głównie na telefonie – ten sam zestaw na małym ekranie.
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // Build produkcyjny: service worker i nagłówki działają inaczej niż w `next dev`.
    command: `npm run build && npx next start -p ${PORT}`,
    url: baseURL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "e2e-placeholder",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
