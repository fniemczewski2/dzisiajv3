// components/tasks/CategoryFilter.tsx
//
// Filtr kategorii zadań – te same przyciski z licznikami co w Finansach i Notatkach, z kolorem kategorii.

import React from "react";
import FilterChips from "../ui/FilterChips";

interface Props {
  categories: readonly string[];
  colors: Readonly<Record<string, string>>;
  /** null = wszystkie. */
  value: string | null;
  onChange: (category: string | null) => void;
}

export default function CategoryFilter({ categories, colors, value, onChange }: Readonly<Props>) {
  return (
    <FilterChips
      legend="Filtruj po kategorii"
      options={categories.map((c) => ({ value: c, label: c, color: colors[c] }))}
      value={value ?? ""}
      onChange={(category) => onChange(category || null)}
    />
  );
}
