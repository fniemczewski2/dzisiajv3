// __tests__/lib/transactionNames.test.ts

import { describe, it, expect } from "vitest";
import { MAX_TRANSACTION_NAME, shortenName, simplifyTransactionName } from "@/lib/transactionNames";

describe("simplifyTransactionName", () => {
  it("nazwa ze słownika sprzedawców wygrywa z resztą opisu", () => {
    expect(simplifyTransactionName("ZAKUP PRZY UŻYCIU KARTY BIEDRONKA 1234 POZNAN")).toBe("Biedronka");
  });

  it("usuwa formułki banku, datę i numer rachunku", () => {
    expect(simplifyTransactionName("PŁATNOŚĆ KARTĄ 01.02.2026 Serwis Rowerowy 12345678901234567890123456")).toBe(
      "Serwis Rowerowy"
    );
  });

  it("w przelewie zostaje odbiorca, tytuł jest odcinany", () => {
    expect(simplifyTransactionName("JAN KOWALSKI TYTUŁEM: zwrot za bilety na koncert w grudniu")).toBe("JAN KOWALSKI");
  });

  it("skraca długą nazwę do limitu", () => {
    const out = simplifyTransactionName("A".repeat(200));
    expect(out.length).toBeLessThanOrEqual(MAX_TRANSACTION_NAME);
    expect(out.endsWith("…")).toBe(true);
  });

  it("pusty opis daje nazwę zastępczą", () => {
    expect(simplifyTransactionName("   ")).toBe("Płatność niezidentyfikowana");
    expect(simplifyTransactionName("TRANSAKCJA KARTĄ")).toBe("Płatność niezidentyfikowana");
  });
});

describe("shortenName", () => {
  it("krótki tekst zostaje bez zmian", () => {
    expect(shortenName("Lidl", 10)).toBe("Lidl");
  });

  it("tnie po granicy słowa", () => {
    expect(shortenName("Sklep rowerowy przy rynku", 20)).toBe("Sklep rowerowy…");
  });
});
