// components/year/YearParts.tsx
//
// Wspólne elementy podsumowania roku: kafel z liczbą i zmianą rok do roku, lista pozycji z udziałem
// procentowym oraz wykres miesięczny (słupki, opcjonalnie z rokiem poprzednim dla porównania).

import React from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";

const MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const MONTH_NAMES = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];

/** Zmiana rok do roku. `goodWhenLower` odwraca kolor (opóźnienia i wydatki lepiej, gdy spadają). */
export function Change({
  percent,
  goodWhenLower = false,
}: Readonly<{ percent: number | null; goodWhenLower?: boolean }>) {
  if (percent === null || !Number.isFinite(percent)) return null;
  const rounded = Math.round(percent);
  if (rounded === 0) {
    return (
      <span className="flex items-center gap-0.5 text-xs text-text-secondary tabular-nums">
        <Minus className="h-3 w-3" aria-hidden="true" />
        bez zmian
      </span>
    );
  }
  const up = rounded > 0;
  const good = goodWhenLower ? !up : up;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`flex items-center gap-0.5 text-xs tabular-nums ${good ? "text-success" : "text-danger"}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {up ? "+" : ""}
      {rounded}% rok do roku
    </span>
  );
}

export function StatTile({
  label,
  value,
  note,
  children,
}: Readonly<{ label: string; value: string; note?: string; children?: React.ReactNode }>) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="text-xs text-text-secondary">{label}</p>
      <p className="text-xl leading-tight font-bold text-text tabular-nums">{value}</p>
      {note && <p className="text-xs text-text-secondary tabular-nums">{note}</p>}
      {children}
    </div>
  );
}

export interface ShareRow {
  name: string;
  value: string;
  /** Udział w całości (0–100) – szerokość paska. */
  share: number;
  change?: number | null;
}

/** Lista z paskiem udziału – zastępuje wykres kołowy, czytelna też na wąskim ekranie. */
export function ShareList({ rows, emptyText }: Readonly<{ rows: readonly ShareRow[]; emptyText: string }>) {
  if (rows.length === 0) return <p className="text-sm text-text-secondary">{emptyText}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-text">{row.name}</span>
            <span className="shrink-0 font-semibold text-text tabular-nums">{row.value}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, row.share)}%` }} />
            </span>
            <span className="w-10 shrink-0 text-right text-xs text-text-secondary tabular-nums">
              {Math.round(row.share)}%
            </span>
          </div>
          {row.change !== undefined && <Change percent={row.change} goodWhenLower />}
        </li>
      ))}
    </ul>
  );
}

export interface MonthBar {
  month: number;
  value: number;
  previous?: number | null;
}

/** Słupki miesięczne; cieńszy słupek z tyłu to ten sam miesiąc rok wcześniej. */
export function MonthChart({
  bars,
  format,
  label,
}: Readonly<{ bars: readonly MonthBar[]; format: (value: number) => string; label: string }>) {
  const max = Math.max(1, ...bars.map((b) => Math.max(b.value, b.previous ?? 0)));
  return (
    <figure>
      <figcaption className="sr-only">{label}</figcaption>
      <ul className="flex h-32 items-end gap-1">
        {bars.map((bar) => (
          <li key={bar.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="flex min-h-0 w-full flex-1 items-end justify-center gap-0.5">
              {bar.previous !== null && bar.previous !== undefined && (
                <span
                  className="w-1/3 rounded-t-sm bg-line-strong"
                  style={{ height: `${(bar.previous / max) * 100}%` }}
                  title={`${MONTH_NAMES[bar.month]} rok wcześniej: ${format(bar.previous)}`}
                />
              )}
              <span
                className="w-1/2 rounded-t-sm bg-primary"
                style={{ height: `${(bar.value / max) * 100}%` }}
                title={`${MONTH_NAMES[bar.month]}: ${format(bar.value)}`}
              />
            </span>
            <span className="text-[10px] text-text-secondary tabular-nums">{MONTHS[bar.month]}</span>
          </li>
        ))}
      </ul>
      {/* sr-only na samej tabeli nie ogranicza jej szerokości i rozpychało stronę na telefonie. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.month}>
                <th scope="row">{MONTH_NAMES[bar.month]}</th>
                <td>{format(bar.value)}</td>
                {bar.previous !== null && bar.previous !== undefined && <td>{format(bar.previous)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
