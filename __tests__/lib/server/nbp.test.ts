// __tests__/lib/server/nbp.test.ts
//
// Kurs NBP na dzień operacji: dzień wolny bierze ostatnią wcześniejszą tabelę, data z przyszłości – dzisiejszą.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getEurRate } from "@/lib/server/nbp";

const RESPONSE = {
  rates: [
    { effectiveDate: "2026-12-11", mid: 4.4701 },
    { effectiveDate: "2026-12-14", mid: 4.4621 },
  ],
};

function mockFetch(body: unknown = RESPONSE, ok = true, status = 200) {
  const fetchMock = vi.fn(async (url: string) => {
    void url;
    return { ok, status, json: async () => body } as unknown as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("getEurRate", () => {
  it("bierze ostatnią tabelę z zakresu (niedziela dostaje piątkowy kurs)", async () => {
    const fetchMock = mockFetch();
    // Każdy test pyta o inny dzień: moduł trzyma kursy w pamięci przez całe życie procesu.
    const result = await getEurRate("2026-12-14", "2026-12-20");
    expect(result).toEqual({ rate: 4.4621, effectiveDate: "2026-12-14" });
    expect(String(fetchMock.mock.calls[0][0])).toContain("/2026-12-04/2026-12-14/");
  });

  it("drugie pytanie o ten sam miniony dzień nie odpytuje NBP", async () => {
    const fetchMock = mockFetch();
    await getEurRate("2026-11-10", "2026-12-20");
    await getEurRate("2026-11-10", "2026-12-20");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("data z przyszłości pyta o dzisiejszy kurs", async () => {
    const fetchMock = mockFetch();
    await getEurRate("2027-05-01", "2026-10-15");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/2026-10-05/2026-10-15/");
  });

  it("błąd NBP i pusta odpowiedź kończą się wyjątkiem", async () => {
    mockFetch({}, false, 404);
    await expect(getEurRate("2026-09-09", "2026-12-20")).rejects.toThrow("404");
    mockFetch({ rates: [] });
    await expect(getEurRate("2026-09-10", "2026-12-20")).rejects.toThrow("nie podał kursu");
  });

  it("odrzuca datę w złym formacie", async () => {
    mockFetch();
    await expect(getEurRate("10.09.2026", "2026-12-20")).rejects.toThrow("Nieprawidłowa data");
  });
});
