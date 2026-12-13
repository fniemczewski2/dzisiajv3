// e2e/public-pages.spec.ts
//
// Strony dostępne bez konta oraz przekierowanie z widoku wymagającego logowania.

import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  { path: "/start", heading: /Dzisiaj/i },
  { path: "/demo", heading: /Demo/i },
  { path: "/guide", heading: /./ },
  { path: "/privacy", heading: /./ },
  { path: "/terms", heading: /./ },
];

test.describe("strony publiczne", () => {
  for (const page_ of PUBLIC_PAGES) {
    test(`${page_.path} otwiera się bez konta`, async ({ page }) => {
      const response = await page.goto(page_.path);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("h1").first()).toHaveText(page_.heading);
    });
  }

  test("strona logowania ma przycisk logowania Google", async ({ page }) => {
    await page.goto("/start");
    await expect(page.getByRole("button", { name: /Google/i })).toBeVisible();
  });

  test("widok wymagający konta przenosi na stronę logowania z parametrem powrotu", async ({ page }) => {
    await page.goto("/people");
    await page.waitForURL(/\/start/);
    expect(new URL(page.url()).searchParams.get("next")).toBe("/people");
  });

  // Strażnik stron (proxy.ts) przechwytuje każdą ścieżkę spoza PUBLIC_PATHS, także nieistniejącą,
  // więc niezalogowany nigdy nie zobaczy strony 404 – zamiast niej dostaje stronę logowania.
  // To celowe: bez logowania nie wycieka informacja, które adresy w aplikacji istnieją.
  test("nieistniejący adres też przechodzi przez stronę logowania", async ({ page }) => {
    await page.goto("/nie-ma-takiej-strony");
    await page.waitForURL(/\/start/);
    expect(new URL(page.url()).searchParams.get("next")).toBe("/nie-ma-takiej-strony");
  });
});
