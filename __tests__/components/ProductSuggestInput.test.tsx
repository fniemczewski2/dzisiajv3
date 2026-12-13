// __tests__/components/ProductSuggestInput.test.tsx

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ProductSuggestInput, { matchProductNames } from "@/components/shopping/ProductSuggestInput";
import { nameKey } from "@/lib/prices/text";
import type { ProductPrice } from "@/types/prices";

const price = (name: string, avg: number): ProductPrice => ({
  id: name,
  user_id: "u1",
  name,
  name_key: nameKey(name),
  unit: "szt.",
  avg_price: avg,
  occurrences: 3,
  updated_at: "2026-12-01T10:00:00Z",
});

const NAMES = ["Mleko 2%", "Masło extra", "Chleb żytni", "Jogurt naturalny"];

describe("matchProductNames", () => {
  it("najpierw dopasowania od początku nazwy, potem ze środka", () => {
    expect(matchProductNames(["Masło extra", "Chleb z masłem"], "mas")).toEqual(["Masło extra", "Chleb z masłem"]);
  });

  it("ignoruje wielkość liter i polskie znaki", () => {
    expect(matchProductNames(NAMES, "ZYTNI")).toEqual(["Chleb żytni"]);
  });

  it("pusty tekst nie daje podpowiedzi", () => {
    expect(matchProductNames(NAMES, "   ")).toEqual([]);
  });

  it("pomija nazwę identyczną z wpisaną", () => {
    expect(matchProductNames(["Mleko"], "mleko")).toEqual([]);
  });
});

describe("ProductSuggestInput", () => {
  it("pokazuje podpowiedzi z ceną i wstawia wybraną nazwę", () => {
    const onChange = vi.fn();
    render(
      <ProductSuggestInput
        value="mle"
        onChange={onChange}
        suggestions={NAMES}
        prices={[price("Mleko 2%", 3.49)]}
        ariaLabel="Nowy produkt"
      />
    );
    fireEvent.focus(screen.getByLabelText("Nowy produkt"));
    expect(screen.getByText(/3,49/)).toBeTruthy();
    fireEvent.click(screen.getByText("Mleko 2%"));
    expect(onChange).toHaveBeenCalledWith("Mleko 2%");
  });

  it("bez dopasowań nie ma listy", () => {
    render(
      <ProductSuggestInput value="xyz" onChange={vi.fn()} suggestions={NAMES} prices={[]} ariaLabel="Nowy produkt" />
    );
    fireEvent.focus(screen.getByLabelText("Nowy produkt"));
    expect(screen.queryByText("Mleko 2%")).toBeNull();
  });
});
