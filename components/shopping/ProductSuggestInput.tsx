// components/shopping/ProductSuggestInput.tsx
//
// Pole nazwy produktu z podpowiedziami z katalogu cen i z przepisów (components/ui/SuggestInput.tsx):
// dopasowanie po dowolnym fragmencie, bez względu na wielkość liter i polskie znaki, z ceną obok nazwy.

import React, { useMemo } from "react";
import SuggestInput from "@/components/ui/SuggestInput";
import { lookupPrice } from "@/lib/prices/lookup";
import { formatUnitPrice, nameKey } from "@/lib/prices/text";
import type { ProductPrice } from "@/types/prices";

/** Ile podpowiedzi pokazujemy – lista ma być do ogarnięcia wzrokiem, nie do przewijania. */
const MAX_SUGGESTIONS = 8;

interface Props {
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly string[];
  prices: readonly ProductPrice[];
  ariaLabel: string;
  placeholder?: string;
  className?: string;
}

/** Dopasowania: najpierw zaczynające się od wpisanego tekstu, potem zawierające go w środku. */
export function matchProductNames(suggestions: readonly string[], query: string): string[] {
  const key = nameKey(query);
  if (!key) return [];
  const starts: string[] = [];
  const contains: string[] = [];
  for (const name of suggestions) {
    const candidate = nameKey(name);
    if (candidate === key) continue;
    if (candidate.startsWith(key)) starts.push(name);
    else if (candidate.includes(key)) contains.push(name);
    if (starts.length >= MAX_SUGGESTIONS) break;
  }
  return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
}

export default function ProductSuggestInput({
  value,
  onChange,
  suggestions,
  prices,
  ariaLabel,
  placeholder,
  className = "input-field w-full py-2",
}: Readonly<Props>) {
  const matches = useMemo(() => matchProductNames(suggestions, value), [suggestions, value]);

  return (
    <SuggestInput
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      matches={matches}
      className={className}
      renderHint={(name) => {
        const price = lookupPrice(prices, name);
        return price ? (
          <span className="shrink-0 text-xs text-text-secondary tabular-nums">
            {formatUnitPrice(price.avg_price, price.unit)}
          </span>
        ) : null;
      }}
    />
  );
}
