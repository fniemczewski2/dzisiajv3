// components/letters/LetterDetailsFields.tsx
//
// Pola pisma zgodne z notatkami wtyczki Obsidiana „Zeszyt – pisma”: status, data złożenia, sposób złożenia,
// nadawca, tytuł, znak sprawy, załączniki, „do wiadomości”, data otrzymania odpowiedzi. Wspólne dla formularza
// nowego pisma i edycji na liście.

import React from "react";
import { LETTER_CHANNELS, LETTER_STATUSES, type LetterDetails, type LetterStatus } from "@/types/letters";

interface Props {
  idPrefix: string;
  value: LetterDetails;
  onChange: (patch: Partial<LetterDetails>) => void;
  disabled?: boolean;
}

/** Lista z pola tekstowego: jedna pozycja w wierszu, bez pustych. */
export function linesToList(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

export default function LetterDetailsFields({ idPrefix, value, onChange, disabled }: Readonly<Props>) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const text = (v: string) => (v.trim() ? v : null);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={id("status")} className="form-label">
            Status:
          </label>
          <select
            id={id("status")}
            value={value.status ?? "wysłane"}
            onChange={(e) => onChange({ status: e.target.value as LetterStatus })}
            className="input-field"
            disabled={disabled}
          >
            {LETTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={id("sent")} className="form-label">
            Data złożenia (wysłania):
          </label>
          <input
            id={id("sent")}
            type="date"
            value={value.sent_date ?? ""}
            onChange={(e) => onChange({ sent_date: e.target.value || null })}
            className="input-field w-full"
            disabled={disabled}
          />
        </div>
        <div>
          <label htmlFor={id("channel")} className="form-label">
            Sposób złożenia:
          </label>
          <select
            id={id("channel")}
            value={value.channel ?? ""}
            onChange={(e) => onChange({ channel: e.target.value || null })}
            className="input-field"
            disabled={disabled}
          >
            <option value="">–</option>
            {LETTER_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("sender")} className="form-label">
            Nadawca:
          </label>
          <input
            id={id("sender")}
            value={value.sender ?? ""}
            onChange={(e) => onChange({ sender: text(e.target.value) })}
            className="input-field"
            placeholder="np. Fundacja „Zapłon”"
            maxLength={200}
            disabled={disabled}
          />
        </div>
        <div>
          <label htmlFor={id("place")} className="form-label">
            Miejscowość (przy dacie):
          </label>
          <input
            id={id("place")}
            value={value.issue_place ?? ""}
            onChange={(e) => onChange({ issue_place: text(e.target.value) })}
            className="input-field"
            placeholder="np. Poznań"
            maxLength={100}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("title")} className="form-label">
            Tytuł pisma:
          </label>
          <input
            id={id("title")}
            value={value.title ?? ""}
            onChange={(e) => onChange({ title: text(e.target.value) })}
            className="input-field"
            placeholder="np. WNIOSEK"
            maxLength={200}
            disabled={disabled}
          />
        </div>
        <div>
          <label htmlFor={id("subtitle")} className="form-label">
            Podtytuł:
          </label>
          <input
            id={id("subtitle")}
            value={value.subtitle ?? ""}
            onChange={(e) => onChange({ subtitle: text(e.target.value) })}
            className="input-field"
            placeholder="np. o udostępnienie informacji publicznej"
            maxLength={300}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("case")} className="form-label">
            Znak sprawy (organu):
          </label>
          <input
            id={id("case")}
            value={value.case_number ?? ""}
            onChange={(e) => onChange({ case_number: text(e.target.value) })}
            className="input-field"
            maxLength={100}
            disabled={disabled}
          />
        </div>
        <div>
          <label htmlFor={id("received")} className="form-label">
            Data otrzymania odpowiedzi:
          </label>
          <input
            id={id("received")}
            type="date"
            value={value.response_received_date ?? ""}
            onChange={(e) => onChange({ response_received_date: e.target.value || null })}
            className="input-field w-full"
            disabled={disabled}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("enclosures")} className="form-label">
            Załączniki (jeden w wierszu):
          </label>
          <textarea
            id={id("enclosures")}
            value={(value.enclosures ?? []).join("\n")}
            onChange={(e) => onChange({ enclosures: e.target.value.split("\n") })}
            onBlur={(e) => onChange({ enclosures: linesToList(e.target.value) })}
            className="input-field"
            rows={2}
            disabled={disabled}
          />
        </div>
        <div>
          <label htmlFor={id("copies")} className="form-label">
            Do wiadomości (jeden w wierszu):
          </label>
          <textarea
            id={id("copies")}
            value={(value.copies_to ?? []).join("\n")}
            onChange={(e) => onChange({ copies_to: e.target.value.split("\n") })}
            onBlur={(e) => onChange({ copies_to: linesToList(e.target.value) })}
            className="input-field"
            rows={2}
            disabled={disabled}
          />
        </div>
      </div>
    </div>
  );
}
