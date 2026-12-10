// __tests__/lib/letterCases.test.ts

import { describe, expect, it } from "vitest";
import {
  caseSignatureOf,
  isSenderAllowed,
  letterSignature,
  nextItemNumber,
  signatureFromSubject,
  groupLettersByCase,
  normalizeSenderList,
} from "@/lib/letterCases";

describe("letterSignature", () => {
  it("pierwsze pismo zachowuje sygnaturę sprawy, kolejne dostają przyrostek", () => {
    expect(letterSignature("1.12.2026.U", 1)).toBe("1.12.2026.U");
    expect(letterSignature("1.12.2026.U", 3)).toBe("1.12.2026.U/3");
  });

  it("numer zerowy i ujemny traktujemy jak pierwsze pismo", () => {
    expect(letterSignature("1.12.2026.U", 0)).toBe("1.12.2026.U");
  });
});

describe("nextItemNumber", () => {
  it("bierze kolejny po największym, także przy lukach", () => {
    expect(nextItemNumber([])).toBe(1);
    expect(nextItemNumber([1, 2, 5])).toBe(6);
    expect(nextItemNumber([3, 1])).toBe(4);
  });
});

describe("caseSignatureOf", () => {
  it("obcina przyrostek pisma", () => {
    expect(caseSignatureOf("1.12.2026.U/3")).toBe("1.12.2026.U");
    expect(caseSignatureOf("1.12.2026.U")).toBe("1.12.2026.U");
  });
});

describe("signatureFromSubject", () => {
  it("znajduje sygnaturę w obudowanym temacie", () => {
    expect(signatureFromSubject("Re: odpowiedź na wniosek 12.11.2026.U/2 - UM Poznań")).toBe("12.11.2026.U");
    expect(signatureFromSubject("1.12.2026.ABC")).toBe("1.12.2026.ABC");
  });

  it("temat bez sygnatury i pusty nie dają dopasowania", () => {
    expect(signatureFromSubject("Zwykła wiadomość")).toBeNull();
    expect(signatureFromSubject("")).toBeNull();
    expect(signatureFromSubject("data 12.11.2026 bez kodu")).toBeNull();
  });
});

describe("isSenderAllowed", () => {
  it("pusta lista dopuszcza każdego", () => {
    expect(isSenderAllowed("ktokolwiek@example.com", [])).toBe(true);
  });

  it("dopasowanie po pełnym adresie, bez względu na wielkość liter i nazwę nadawcy", () => {
    expect(isSenderAllowed("Urząd Miasta <Kancelaria@UM.Poznan.PL>", ["kancelaria@um.poznan.pl"])).toBe(true);
    expect(isSenderAllowed("inny@um.poznan.pl", ["kancelaria@um.poznan.pl"])).toBe(false);
  });

  it("wpis bez małpy działa jak domena, razem z poddomenami", () => {
    expect(isSenderAllowed("kancelaria@um.poznan.pl", ["poznan.pl"])).toBe(true);
    expect(isSenderAllowed("x@gov.pl", ["gov.pl"])).toBe(true);
    expect(isSenderAllowed("x@niegov.pl", ["gov.pl"])).toBe(false);
  });

  it("nadawca bez adresu nie przechodzi przy ustawionej liście", () => {
    expect(isSenderAllowed("Anonim", ["gov.pl"])).toBe(false);
  });
});

describe("groupLettersByCase", () => {
  const letter = (id: string, caseId: string | null, item: number | null, signature: string, issue: string) => ({
    id,
    case_id: caseId,
    case_item_number: item,
    signature,
    recipient: "Urząd Miasta",
    issue_date: issue,
  });

  it("łączy pisma jednej sprawy i porządkuje je numerem w sprawie", () => {
    const groups = groupLettersByCase([
      letter("b", "case-1", 2, "1.12.2026.U/2", "2026-12-05"),
      letter("a", "case-1", 1, "1.12.2026.U", "2026-12-01"),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].signature).toBe("1.12.2026.U");
    expect(groups[0].letters.map((l) => l.id)).toEqual(["a", "b"]);
  });

  it("pismo bez sprawy tworzy własną grupę", () => {
    const groups = groupLettersByCase([
      letter("a", null, null, "2.12.2026.S", "2026-12-02"),
      letter("b", null, null, "1.12.2026.U", "2026-12-01"),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["letter:a", "letter:b"]);
  });

  it("zachowuje kolejność wejścia spraw", () => {
    const groups = groupLettersByCase([
      letter("c", "case-2", 1, "2.12.2026.S", "2026-12-07"),
      letter("a", "case-1", 1, "1.12.2026.U", "2026-12-01"),
      letter("b", "case-1", 2, "1.12.2026.U/2", "2026-12-09"),
    ]);
    expect(groups.map((g) => g.caseId)).toEqual(["case-2", "case-1"]);
  });
});

describe("normalizeSenderList", () => {
  it("przycina, sprowadza do małych liter i usuwa powtórzenia", () => {
    expect(normalizeSenderList([" UM.Poznan.PL ", "um.poznan.pl", "@gov.pl"])).toEqual(["um.poznan.pl", "gov.pl"]);
  });

  it("pomija wpisy, które nigdy by nie pasowały", () => {
    expect(normalizeSenderList(["", "poznan", "sekretariat@", "a b@c.pl"])).toEqual([]);
  });

  it("przyjmuje pełne adresy", () => {
    expect(normalizeSenderList(["sekretariat@um.poznan.pl"])).toEqual(["sekretariat@um.poznan.pl"]);
  });
});
