// components/finance/FinanceFilters.tsx
//
// Filtr kategorii w Finansach – przyciski z licznikami, jak foldery w Notatkach.

import React from "react";
import { ToggleChip } from "../ui/CommonButtons";

interface Props {
  /** Kategorie z liczbą pozycji (lib/billSort.ts → categoryCounts). */
  counts: ReadonlyArray<[string, number]>;
  /** Wybrana kategoria; pusty napis = wszystkie. */
  category: string;
  onChange: (category: string) => void;
}

export default function FinanceFilters({ counts, category, onChange }: Readonly<Props>) {
  if (counts.length === 0) return null;
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  return (
    <fieldset className="m-0 mb-4 flex min-w-0 flex-wrap gap-2 border-0 p-0">
      <legend className="sr-only">Kategorie</legend>
      <ToggleChip label={`Wszystkie (${total})`} active={!category} onClick={() => onChange("")} />
      {counts.map(([name, count]) => (
        <ToggleChip key={name} label={`${name} (${count})`} active={category === name} onClick={() => onChange(name)} />
      ))}
    </fieldset>
  );
}
