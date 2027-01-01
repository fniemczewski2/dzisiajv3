// __tests__/lib/deleteQuestion.test.ts

import { expect, it } from "vitest";
import { deleteQuestion } from "@/lib/deleteQuestion";

it("podaje nazwę wpisu i skutek usunięcia", () => {
  expect(deleteQuestion("Faktura za grudzień")).toBe("Usunąć „Faktura za grudzień”?");
  expect(deleteQuestion(" Biuro\n dom ", "Zniknie.")).toBe("Usunąć „Biuro dom”? Zniknie.");
});

it("cudzysłów w nazwie zamienia na wewnętrzny", () => {
  expect(deleteQuestion("Projekt „Klimat”")).toBe("Usunąć „Projekt »Klimat«”?");
});

it("skraca długą nazwę, a bez nazwy pyta ogólnie", () => {
  expect(deleteQuestion("a".repeat(80))).toBe(`Usunąć „${"a".repeat(59)}…”?`);
  expect(deleteQuestion("")).toBe("Usunąć ten wpis?");
  expect(deleteQuestion(undefined)).toBe("Usunąć ten wpis?");
});
