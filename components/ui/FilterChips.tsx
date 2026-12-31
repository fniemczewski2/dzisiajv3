// components/ui/FilterChips.tsx
//
// Filtr listy w całej aplikacji: przyciski z licznikami (foldery notatek, kategorie finansów i zadań, platformy).

import React from "react";
import { ToggleChip } from "./CommonButtons";

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
  color?: string;
}

interface Props {
  /** Nazwa grupy dla czytników ekranu. */
  legend: string;
  options: readonly FilterOption[];
  /** Pusty napis = „Wszystkie”. */
  value: string;
  onChange: (value: string) => void;
  /** Licznik przy „Wszystkie”. */
  total?: number;
}

const withCount = (label: string, count?: number) => (count === undefined ? label : `${label} (${count})`);

export default function FilterChips({ legend, options, value, onChange, total }: Readonly<Props>) {
  if (options.length === 0) return null;
  return (
    <fieldset className="m-0 mb-4 flex min-w-0 flex-wrap gap-2 border-0 p-0">
      <legend className="sr-only">{legend}</legend>
      <ToggleChip label={withCount("Wszystkie", total)} active={!value} onClick={() => onChange("")} />
      {options.map((option) => (
        <ToggleChip
          key={option.value}
          label={withCount(option.label, option.count)}
          color={option.color}
          active={value === option.value}
          onClick={() => onChange(option.value)}
        />
      ))}
    </fieldset>
  );
}
