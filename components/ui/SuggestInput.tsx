// components/ui/SuggestInput.tsx
//
// Pole tekstowe z listą podpowiedzi. Zamiast <datalist> (na iOS bywa niewidoczny, a w Chrome dopasowuje tylko
// od początku nazwy) zwykła lista przycisków. Lista to przyciski, nie role ARIA listbox – czytnik ekranu dostaje
// elementy, które naprawdę da się kliknąć, a klawiatura działa strzałkami i tabulatorem.

import React, { useRef, useState } from "react";

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> {
  value: string;
  onChange: (value: string) => void;
  /** Podpowiedzi już przefiltrowane dla bieżącej wartości. */
  matches: readonly string[];
  /** Dodatkowa informacja po prawej stronie podpowiedzi. */
  renderHint?: (name: string) => React.ReactNode;
}

export default function SuggestInput({
  value,
  onChange,
  matches,
  renderHint,
  className = "input-field",
  ...input
}: Readonly<Props>) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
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
        {...input}
        type="text"
        autoComplete="off"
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
          {matches.map((name, index) => (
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
                {renderHint?.(name)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
