// components/calendar/EventShowAsSelect.tsx
//
// „Pokaż jako”: czy wydarzenie zajmuje czas. Domyślnie „niedostępny”. Wydarzenia oznaczone
// jako „dostępny” są pomijane przy wysyłaniu wpisów „Nieobecność” do kalendarzy niedostępności
// (lib/availability.ts).

import React from "react";
import { DEFAULT_EVENT_SHOW_AS, EVENT_SHOW_AS_LABELS, type EventShowAs } from "@/types/events";

interface Props {
  id: string;
  value: EventShowAs | null | undefined;
  onChange: (value: EventShowAs) => void;
  disabled?: boolean;
}

export default function EventShowAsSelect({ id, value, onChange, disabled }: Readonly<Props>) {
  return (
    <div>
      <label htmlFor={id} className="form-label">
        Pokaż jako:
      </label>
      <select
        id={id}
        value={value ?? DEFAULT_EVENT_SHOW_AS}
        onChange={(e) => onChange(e.target.value as EventShowAs)}
        className="input-field w-full"
        disabled={disabled}
      >
        {Object.entries(EVENT_SHOW_AS_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
