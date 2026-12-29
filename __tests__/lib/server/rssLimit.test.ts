// __tests__/lib/server/rssLimit.test.ts

import { describe, it, expect, vi, afterEach } from "vitest";
import { getFeed } from "@/lib/server/rss";
import { RSS_LIMITS } from "@/config/server";

afterEach(() => vi.unstubAllGlobals());

describe("limit rozmiaru kanału", () => {
  it("przerywa czytanie po przekroczeniu limitu (bez Content-Length)", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(RSS_LIMITS.maxBytes / 2 + 1));
        if (pulled > 50) controller.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body)));
    const result = await getFeed("https://duzy.example/feed", false);
    expect(result.error).toMatch(/za duży/);
    expect(pulled).toBeLessThan(10);
  });
});
