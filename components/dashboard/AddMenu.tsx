// components/dashboard/AddMenu.tsx
//
// Jeden przycisk „Dodaj” w nagłówku dnia: zadanie, wydarzenie albo notatka.

import React, { useEffect, useId, useRef, useState } from "react";
import { Calendar, ListTodo, Plus, StickyNote } from "lucide-react";

export type AddKind = "task" | "event" | "note";

const OPTIONS = [
  { kind: "task", label: "Zadanie", Icon: ListTodo },
  { kind: "event", label: "Wydarzenie", Icon: Calendar },
  { kind: "note", label: "Notatka", Icon: StickyNote },
] as const;

export default function AddMenu({ onAdd }: Readonly<{ onAdd: (kind: AddKind) => void }>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative flex shrink-0"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-card border border-line bg-card px-3 font-bold text-primary transition-colors hover:border-info-line hover:bg-info-soft hover:text-info sm:px-4"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Dodaj</span>
      </button>
      {open && (
        <ul
          id={listId}
          className="absolute top-full right-0 z-30 mt-1 w-48 rounded-card border border-line bg-card p-1 shadow-lg"
        >
          {OPTIONS.map(({ kind, label, Icon }) => (
            <li key={kind}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onAdd(kind);
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-text transition-colors hover:bg-surface"
              >
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
