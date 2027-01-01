// @vitest-environment node
// __tests__/lib/server/mailPdf.test.ts

import { describe, expect, it } from "vitest";
import { renderMailPdf } from "@/lib/server/mailPdf";

describe("renderMailPdf", () => {
  it("tworzy plik PDF z polskimi znakami", async () => {
    const bytes = await renderMailPdf("10.02.2026.S-1", {
      from: "ja@example.org",
      subject: "Skarga na bezczynność",
      timestamp: Date.parse("2026-02-10T10:00:00Z"),
      body: "Zażółć gęślą jaźń",
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});
