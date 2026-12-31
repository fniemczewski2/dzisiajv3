// __tests__/lib/networkError.test.ts

import { afterEach, describe, expect, it, vi } from "vitest";
import { errorMessage, isNetworkError, OFFLINE_MESSAGE } from "@/lib/networkError";

afterEach(() => vi.unstubAllGlobals());

describe("komunikat o braku sieci", () => {
  it.each(["Failed to fetch", "TypeError: Load failed", "NetworkError when attempting to fetch resource."])(
    "rozpoznaje błąd przeglądarki: %s",
    (message) => {
      expect(isNetworkError({ message })).toBe(true);
      expect(errorMessage("Błąd pobierania notatek.", { message })).toBe(OFFLINE_MESSAGE);
    }
  );

  it("inny błąd zostawia komunikat modułu", () => {
    vi.stubGlobal("navigator", { onLine: true });
    expect(errorMessage("Błąd pobierania notatek.", { message: "permission denied" })).toBe("Błąd pobierania notatek.");
  });

  it("bez sieci zamienia nieudane operacje, ale nie walidację", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(errorMessage("Nie udało się zapisać rachunku.")).toBe(OFFLINE_MESSAGE);
    expect(errorMessage("Podaj nazwę i cenę produktu.")).toBe("Podaj nazwę i cenę produktu.");
  });
});
