// components/dashboard/DayHeader.tsx

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
import AddMenu, { type AddKind } from "./AddMenu";
import DatePickerDialog from "./DatePickerDialog";
import { DashboardWidgets } from "../widgets/DashboardWidgets";
import { useMemo, useState } from "react";
import { getPolishHolidays } from "@/lib/holidays";
import { Settings } from "@/types/settings";
import { format } from "date-fns";
import { pl } from "date-fns/locale";

const NoteForm = dynamic(() => import("../notes/NoteForm"), { ssr: false });

interface DayHeaderProps {
  date: Date;
  dateStr: string;
  onPrev(): void;
  onNext(): void;
  onSelectDate?: (date: Date) => void;
  handleAddDraft: (type: "task" | "event") => void;
  settings: Settings;
  loadingSettings: boolean;
  /** Tytuł zamiast nazwy dnia (widok tygodnia: zakres dat); święta pokazują wtedy kolumny dni. */
  rangeLabel?: string;
}

export default function DayHeader({
  date,
  dateStr,
  onPrev,
  onNext,
  onSelectDate,
  handleAddDraft,
  settings,
  loadingSettings,
  rangeLabel,
}: Readonly<DayHeaderProps>) {
  const holiday = useMemo(() => {
    const map = getPolishHolidays(date.getFullYear());
    return map[dateStr] ?? null;
  }, [dateStr, date]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const title = rangeLabel ?? format(date, "eeee, d\u00A0MMM", { locale: pl });

  const handleAdd = (kind: AddKind) => {
    if (kind === "note") setNoteOpen(true);
    else handleAddDraft(kind);
  };

  return (
    <>
      <div className="relative flex items-stretch justify-between gap-2">
        <div className="card flex w-full max-w-none min-w-0 items-center p-1 md:max-w-none">
          <button
            onClick={onPrev}
            type="button"
            className="rounded-xl bg-transparent p-2 text-text-secondary transition-colors hover:bg-surface hover:text-text sm:p-2.5"
            title="Poprzedni dzień"
            aria-label="Poprzedni dzień"
          >
            <ChevronLeft aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>

          <div className="flex min-w-0 flex-1 flex-col items-center">
            <h1 className="page-title text-center text-lg sm:text-2xl" aria-live="polite">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                aria-haspopup="dialog"
                title="Wybierz datę"
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 transition-colors hover:bg-surface"
              >
                <span className="first-letter:uppercase">{title}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              </button>
            </h1>
            {holiday && !rangeLabel && <span className="text-xs font-medium text-warning">{holiday}</span>}
          </div>

          <button
            onClick={onNext}
            type="button"
            className="rounded-xl bg-transparent p-2 text-text-secondary transition-colors hover:bg-surface hover:text-text sm:p-2.5"
            title="Następny dzień"
            aria-label="Następny dzień"
          >
            <ChevronRight aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
        </div>

        <AddMenu onAdd={handleAdd} />
      </div>

      {noteOpen && (
        <div className="animate-in fade-in slide-in-from-top-4">
          <NoteForm onChange={() => setNoteOpen(false)} onCancel={() => setNoteOpen(false)} />
        </div>
      )}

      <DatePickerDialog
        open={pickerOpen}
        date={date}
        onClose={() => setPickerOpen(false)}
        onSelect={(d) => onSelectDate?.(d)}
      />

      <DashboardWidgets settings={settings} loading={loadingSettings} date={dateStr} />
    </>
  );
}
