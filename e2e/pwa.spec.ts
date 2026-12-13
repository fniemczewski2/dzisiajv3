// e2e/pwa.spec.ts
//
// PWA: manifest, rejestracja service workera i zachowanie bez sieci. To jedyna część aplikacji,
// której nie da się sprawdzić w jsdom – service worker istnieje wyłącznie w prawdziwej przeglądarce.

import { expect, test } from "@playwright/test";

test.describe("PWA", () => {
  test("manifest ma nazwę, ikony i tryb standalone", async ({ request }) => {
    const response = await request.get("/manifest.json");
    expect(response.status()).toBe(200);
    const manifest = (await response.json()) as {
      name?: string;
      display?: string;
      icons?: { sizes?: string }[];
      start_url?: string;
    };
    expect(manifest.name).toBeTruthy();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBeTruthy();
    expect(manifest.icons?.map((i) => i.sizes)).toContain("512x512");
  });

  test("service worker rejestruje się i przejmuje stronę", async ({ page }) => {
    await page.goto("/start");
    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return registration.scope;
    });
    expect(scope).toContain("127.0.0.1");
  });

  test("bez sieci strona nadal się otwiera z pamięci podręcznej", async ({ page, context }) => {
    await page.goto("/start");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Drugie wejście zapełnia cache odpowiedziami nawigacyjnymi.
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("h1").first()).toBeVisible();
    await context.setOffline(false);
  });
});
