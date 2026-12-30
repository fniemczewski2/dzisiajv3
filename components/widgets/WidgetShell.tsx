// components/widgets/WidgetShell.tsx
//
// Zwijany znacznik planu dnia: przycisk z ikoną i wartością oraz panel z pełną kontrolką. Rozwinięcie
// kliknięciem nie jest zapisywane (po odświeżeniu znacznik znów jest zwinięty); znaczniki wskazane
// w Ustawieniach są stale rozwinięte i nie mają przycisku. Poza planem dnia (brak kontekstu) – sam panel.

import React, { createContext, useContext, useId } from "react";
import type { LucideIcon } from "lucide-react";
import type { DashboardWidgetId } from "@/config/widgets";

interface WidgetLayout {
  pinned: ReadonlySet<DashboardWidgetId>;
  open: ReadonlySet<DashboardWidgetId>;
  toggle(id: DashboardWidgetId): void;
}

export const WidgetLayoutContext = createContext<WidgetLayout | null>(null);

interface WidgetShellProps {
  id: DashboardWidgetId;
  Icon: LucideIcon;
  label: string;
  value: string;
  /** Postęp 0–100: pasek na dole zwiniętego znacznika. */
  progress?: number;
  /** Cel przekroczony albo wartość poza normą. */
  warn?: boolean;
  children: React.ReactNode;
}

export default function WidgetShell({ id, Icon, label, value, progress, warn, children }: Readonly<WidgetShellProps>) {
  const layout = useContext(WidgetLayoutContext);
  const panelId = useId();

  if (!layout) return <>{children}</>;
  if (layout.pinned.has(id)) return <div className="order-2 min-w-0 basis-full *:mb-0!">{children}</div>;

  const open = layout.open.has(id);
  return (
    <>
      <button
        type="button"
        onClick={() => layout.toggle(id)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title={label}
        className={`relative order-1 flex min-h-11 min-w-24 flex-1 items-center justify-center gap-2 overflow-hidden rounded-card border bg-card px-3 text-sm font-bold text-text-secondary tabular-nums transition-colors hover:border-line-strong hover:text-text ${
          open ? "border-primary text-text" : "border-line"
        }`}
      >
        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="sr-only">{label}: </span>
        <span className="truncate">{value}</span>
        {progress !== undefined && (
          <span
            aria-hidden="true"
            className={`absolute bottom-0 left-0 h-1 ${warn ? "bg-warning" : "bg-(--theme-fill)"}`}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        )}
      </button>
      {open && (
        <div id={panelId} className="order-2 min-w-0 basis-full *:mb-0!">
          {children}
        </div>
      )}
    </>
  );
}
