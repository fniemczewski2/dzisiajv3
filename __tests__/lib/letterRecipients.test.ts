// __tests__/lib/letterRecipients.test.ts

import { describe, expect, it } from "vitest";
import { matchRecipients, usedRecipients } from "@/lib/letterRecipients";

const letters = ["Urząd Gminy", "Sąd Rejonowy", "Sąd Rejonowy", " "].map((recipient) => ({ recipient }));

describe("podpowiedzi adresatów", () => {
  it("usuwa powtórzenia i puste, najczęstsi na początku", () => {
    expect(usedRecipients(letters)).toEqual(["Sąd Rejonowy", "Urząd Gminy"]);
  });

  it("filtruje po fragmencie i nie podpowiada wpisanej w całości wartości", () => {
    const used = usedRecipients(letters);
    expect(matchRecipients(used, "gmin")).toEqual(["Urząd Gminy"]);
    expect(matchRecipients(used, "Urząd Gminy")).toEqual([]);
    expect(matchRecipients(used, "")).toEqual(used);
  });
});
