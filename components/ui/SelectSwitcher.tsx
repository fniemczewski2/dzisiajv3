// components/ui/SelectSwitcher.tsx
//
// Przełącznik widoku listą rozwijaną: ikona z nazwą po lewej, wybór po prawej (profil finansów, rodzaj filmów).

import React, { useId } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
  Icon: LucideIcon;
  title: string;
  /** Etykieta pola dla czytników ekranu. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
}

export default function SelectSwitcher({ Icon, title, label, value, onChange, options }: Readonly<Props>) {
  const id = useId();
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="section-title flex items-center gap-2">
        <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
        {title}
      </h2>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-field w-auto min-w-48 flex-1 sm:flex-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
