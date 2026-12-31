// __tests__/lib/amountFormat.test.ts

import { describe, expect, it } from "vitest";
import { formatAmount, parseAmount, toAmountInput } from "@/lib/amountUtils";
import { formatDatePl } from "@/lib/dateUtils";

describe("kwoty", () => {
  it("wyświetla przecinek dziesiętny", () => {
    expect(formatAmount(2630)).toBe("2630,00");
    expect(formatAmount(167.4, 0)).toBe("167");
  });

  it.each([
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["1 200,50", 1200.5],
    ["", 0],
    ["abc", 0],
  ])("pole „%s” → %d", (raw, value) => {
    expect(parseAmount(raw)).toBe(value);
  });

  it("w polu zamienia kropkę na przecinek", () => {
    expect(toAmountInput(4.21)).toBe("4,21");
    expect(toAmountInput(null)).toBe("");
  });
});

describe("formatDatePl", () => {
  it("dd.MM.rrrr z daty, znacznika czasu i obiektu Date", () => {
    expect(formatDatePl("2026-09-22")).toBe("22.09.2026");
    expect(formatDatePl("2026-09-02T10:00:00+00")).toBe("02.09.2026");
    expect(formatDatePl(new Date(2026, 0, 5))).toBe("05.01.2026");
    expect(formatDatePl("nieznana")).toBe("nieznana");
  });
});
