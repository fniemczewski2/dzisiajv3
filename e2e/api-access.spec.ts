// e2e/api-access.spec.ts
//
// Endpointy z danymi użytkownika odrzucają wywołania bez sesji albo tokenu (zbudowana aplikacja, z proxy.ts).

import { expect, test } from "@playwright/test";

const PROTECTED: { method: "get" | "post"; path: string }[] = [
  { method: "get", path: "/api/news" },
  { method: "get", path: "/api/obsidian/tasks" },
  { method: "get", path: "/api/account/export" },
  { method: "get", path: "/api/mail/image?url=https://example.com/a.png" },
  { method: "get", path: "/api/calendar/sync-calendars" },
  { method: "post", path: "/api/finance/shortcut" },
];

test.describe("API bez autoryzacji", () => {
  for (const { method, path } of PROTECTED) {
    test(`${method.toUpperCase()} ${path} → 401`, async ({ request }) => {
      const response = await request[method](path);
      expect(response.status()).toBe(401);
    });
  }
});
