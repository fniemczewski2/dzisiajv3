// components/finance/FinanceFilters.tsx
//
// Filtr kategorii w Finansach – przyciski z licznikami, jak foldery w Notatkach.

import React from "react";
import FilterChips from "../ui/FilterChips";

interface Props {
  /** Kategorie z liczbą pozycji (lib/billSort.ts → categoryCounts). */
  counts: ReadonlyArray<[string, number]>;
  /** Wybrana kategoria; pusty napis = wszystkie. */
  category: string;
  onChange: (category: string) => void;
}

export default function FinanceFilters({ counts, category, onChange }: Readonly<Props>) {
  return (
    <FilterChips
      legend="Kategorie"
      options={counts.map(([name, count]) => ({ value: name, label: name, count }))}
      total={counts.reduce((sum, [, count]) => sum + count, 0)}
      value={category}
      onChange={onChange}
    />
  );
}
