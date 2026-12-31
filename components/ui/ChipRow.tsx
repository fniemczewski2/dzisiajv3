// components/ui/ChipRow.tsx
//
// Jeden wiersz przycisków filtra, przewijany w poziomie (bez zawijania). Zaznaczony przycisk jest zawsze widoczny.

import React, { useEffect, useRef } from "react";

interface Props {
  /** Nazwa grupy dla czytników ekranu. */
  legend: string;
  children: React.ReactNode;
  className?: string;
}

export default function ChipRow({ legend, children, className = "mb-4" }: Readonly<Props>) {
  const rowRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<Element | null>(null);

  // Wybór zapamiętany lub zmieniony może leżeć poza ekranem. Przesuwamy sam wiersz – scrollIntoView
  // przewinęłoby też stronę.
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    // Tylko po zmianie wyboru: inaczej każde odświeżenie strony cofałoby przewinięcie palcem.
    if (!row || !active || active === shownRef.current) return;
    shownRef.current = active;
    const box = row.getBoundingClientRect();
    const chip = active.getBoundingClientRect();
    if (chip.left < box.left) row.scrollLeft -= box.left - chip.left;
    else if (chip.right > box.right) row.scrollLeft += chip.right - box.right;
  });

  return (
    <fieldset className={`m-0 min-w-0 border-0 p-0 ${className}`}>
      <legend className="sr-only">{legend}</legend>
      {/* Odstęp wewnętrzny: overflow obciąłby obwódkę fokusu przycisków. */}
      <div
        ref={rowRef}
        className="-mx-1 flex scrollbar-thin gap-2 overflow-x-auto overscroll-x-contain p-1 *:shrink-0 *:whitespace-nowrap"
      >
        {children}
      </div>
    </fieldset>
  );
}
