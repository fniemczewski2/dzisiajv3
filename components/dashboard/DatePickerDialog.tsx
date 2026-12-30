// components/dashboard/DatePickerDialog.tsx
//
// Wybór daty planu dnia: siatka miesiąca (od poniedziałku) z oznaczonymi dniami szczególnymi i ich listą.
// Klawiatura: strzałki – dzień/tydzień, PageUp/PageDown – miesiąc.

import React, { useEffect, useRef, useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { eachDayOfInterval, isSameMonth } from "date-fns";
import { pl } from "date-fns/locale";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import SpecialDayList, { useSpecialDays } from "@/components/calendar/BirthdayIndicator";
import { getAppDate } from "@/lib/dateUtils";

interface DatePickerDialogProps {
  open: boolean;
  date: Date;
  onClose: () => void;
  onSelect: (date: Date) => void;
}

const WEEKDAYS = ["pn", "wt", "śr", "cz", "pt", "so", "nd"];
const KEY_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const iconButtonClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface hover:text-text";

function MonthPicker({ date, onClose, onSelect }: Readonly<Omit<DatePickerDialogProps, "open">>) {
  const [focused, setFocused] = useState(date);
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const specialDays = useSpecialDays(focused);
  const today = getAppDate();
  const selected = format(date, "yyyy-MM-dd");
  const focusedKey = format(focused, "yyyy-MM-dd");
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(focused), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(focused), { weekStartsOn: 1 }),
  });

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusedKey}"]`)?.focus();
  }, [focusedKey]);

  const pick = (key: string) => {
    onSelect(new Date(`${key}T12:00:00`));
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    let next: Date | null = null;
    if (e.key in KEY_STEP) next = addDays(focused, KEY_STEP[e.key]);
    else if (e.key === "PageUp") next = addMonths(focused, -1);
    else if (e.key === "PageDown") next = addMonths(focused, 1);
    if (!next) return;
    e.preventDefault();
    moveFocus.current = true;
    setFocused(next);
  };

  return (
    <div className="mx-auto flex max-h-[85vh] w-full max-w-sm flex-col gap-2 overflow-y-auto rounded-card border border-line bg-card p-3 shadow-lg">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={iconButtonClass}
          onClick={() => setFocused(addMonths(focused, -1))}
          aria-label="Poprzedni miesiąc"
          title="Poprzedni miesiąc"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="flex-1 text-center font-bold text-text first-letter:uppercase" aria-live="polite">
          {format(focused, "LLLL yyyy", { locale: pl })}
        </p>
        <button
          type="button"
          className={iconButtonClass}
          onClick={() => setFocused(addMonths(focused, 1))}
          aria-label="Następny miesiąc"
          title="Następny miesiąc"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" className={iconButtonClass} onClick={onClose} aria-label="Zamknij" title="Zamknij">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-semibold text-text-muted" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div ref={gridRef} className="grid grid-cols-7 gap-0.5">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const inMonth = isSameMonth(day, focused);
          const special = specialDays.filter((s) => s.date === key);
          const holiday = special.some((s) => s.kind === "Święto");
          const label = [
            format(day, "d MMMM yyyy, EEEE", { locale: pl }),
            ...special.map((s) => `${s.kind} ${s.title}`),
          ];
          let tone = inMonth ? "text-text" : "text-text-muted";
          if (holiday) tone = "text-warning font-bold";
          return (
            <button
              key={key}
              type="button"
              data-day={key}
              tabIndex={key === focusedKey ? 0 : -1}
              onClick={() => pick(key)}
              onKeyDown={handleKeyDown}
              aria-label={label.join(", ")}
              aria-pressed={key === selected}
              aria-current={key === today ? "date" : undefined}
              className={`relative flex h-11 items-center justify-center rounded-lg border text-sm tabular-nums transition-colors ${
                key === today ? "border-primary" : "border-transparent"
              } ${key === selected ? "bg-info-soft font-bold text-text ring-2 ring-primary ring-inset" : `${tone} hover:bg-surface`}`}
            >
              {day.getDate()}
              {special.length > 0 && (
                <span aria-hidden="true" className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-warning" />
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => pick(today)}
        className="min-h-11 rounded-lg text-sm font-semibold text-primary transition-colors hover:bg-surface"
      >
        Dzisiaj
      </button>
      <SpecialDayList days={specialDays} onPick={pick} />
    </div>
  );
}

export default function DatePickerDialog({ open, ...props }: Readonly<DatePickerDialogProps>) {
  return (
    <Modal open={open} onClose={props.onClose} label="Wybierz datę">
      {open && <MonthPicker {...props} />}
    </Modal>
  );
}
