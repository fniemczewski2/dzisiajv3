// __tests__/lib/mail/pixel.test.ts

import { describe, expect, it } from "vitest";
import { escapeHtml, htmlBodyWithPixel, pixelUrl, PIXEL_GIF_BASE64 } from "@/lib/mail/pixel";

describe("pixelUrl", () => {
  it("składa adres bez podwójnego ukośnika", () => {
    expect(pixelUrl("https://www.dzisiaj.fun/", "abc")).toBe("https://www.dzisiaj.fun/api/mail/pixel/abc.gif");
    expect(pixelUrl("https://www.dzisiaj.fun", "abc")).toBe("https://www.dzisiaj.fun/api/mail/pixel/abc.gif");
  });
});

describe("htmlBodyWithPixel", () => {
  it("zamienia akapity i nową linię, dokleja obrazek", () => {
    const html = htmlBodyWithPixel("Szanowni Państwo,\nwnoszę o\n\nPodpis", "https://x.test/p.gif");
    expect(html).toContain("<p>Szanowni Państwo,<br />wnoszę o</p>");
    expect(html).toContain("<p>Podpis</p>");
    expect(html).toContain('<img src="https://x.test/p.gif" width="1" height="1"');
  });

  it("treść od użytkownika nie może wstrzyknąć znaczników", () => {
    const html = htmlBodyWithPixel('<script>alert("x")</script>', "https://x.test/p.gif");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("escapeHtml", () => {
  it("koduje wszystkie znaki składni", () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;"
    );
  });
});

describe("PIXEL_GIF_BASE64", () => {
  it("dekoduje się do poprawnego GIF-a 1×1", () => {
    const bytes = Buffer.from(PIXEL_GIF_BASE64, "base64");
    expect(bytes.subarray(0, 6).toString("ascii")).toBe("GIF89a");
    expect(bytes.readUInt16LE(6)).toBe(1);
    expect(bytes.readUInt16LE(8)).toBe(1);
  });
});
