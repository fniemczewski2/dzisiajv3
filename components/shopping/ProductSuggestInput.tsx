// components/shopping/ProductSuggestInput.tsx
//
// Pole nazwy produktu z podpowiedziami z katalogu cen i z przepisów. Zamiast <datalist> (na iOS bywa
// niewidoczny, a w Chrome dopasowuje tylko od początku nazwy) zwykła lista przycisków: dopasowanie po
// dowolnym fragmencie, bez względu na wielkość liter i polskie znaki, z ceną obok nazwy.
// Lista to przyciski, nie role ARIA listbox – czytnik ekranu dostaje elementy, które naprawdę da się kliknąć,
// a klawiatura działa strzałkami i tabulatorem.

import React, { useMemo, useRef, useState } from "react";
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
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => matchProductNames(suggestions, value), [suggestions, value]);
  const visible = open && matches.length > 0;

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  /** Strzałki przenoszą ognisko między polem a podpowiedziami; Escape zamyka listę. */
  const moveFocus = (from: number, delta: number) => {
    const buttons = boxRef.current?.querySelectorAll<HTMLButtonElement>("[data-suggestion]");
    if (!buttons || buttons.length === 0) return;
    const next = from + delta;
    if (next < 0) return;
    buttons[Math.min(next, buttons.length - 1)].focus();
  };

  return (
    <div
      ref={boxRef}
      className="relative min-w-0 grow"
      onBlur={(e) => {
        // Lista znika dopiero, gdy ognisko opuści całe pole razem z podpowiedziami.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <input
        type="text"
        aria-label={ariaLabel}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && visible) {
            e.preventDefault();
            moveFocus(-1, 1);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={className}
      />
      {visible && (
        <ul className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-card border border-line-strong bg-surface py-1 shadow-sm">
          {matches.map((name, index) => {
            const price = lookupPrice(prices, name);
            return (
              <li key={name}>
                <button
                  type="button"
                  data-suggestion=""
                  onClick={() => choose(name)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      moveFocus(index, 1);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      moveFocus(index, -1);
                    } else if (e.key === "Escape") {
                      setOpen(false);
                    }
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm text-text transition-colors hover:bg-surface-hover focus:bg-surface-hover"
                >
                  <span className="truncate">{name}</span>
                  {price && (
                    <span className="shrink-0 text-xs text-text-secondary tabular-nums">
                      {formatUnitPrice(price.avg_price, price.unit)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
