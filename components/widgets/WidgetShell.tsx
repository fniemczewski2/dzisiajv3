// components/widgets/WidgetShell.tsx
//
// Znaczniki planu dnia. `WidgetShell` – rozwijany: przycisk z ikoną i wartością, po kliknięciu zastępowany
// panelem z pełną kontrolką i przyciskiem zwijania (element widać zawsze raz). Rozwinięcie nie jest zapisywane;
// znaczniki wskazane w Ustawieniach są stale rozwinięte. `WidgetChip` – tylko do odczytu, nie rozwija się.
// Układ w wierszu: klasa `widget-chips` w styles/globals.css.

import React, { createContext, useContext, useId, useRef } from "react";
import { ChevronUp, type LucideIcon } from "lucide-react";
import type { DashboardWidgetId } from "@/config/widgets";

interface WidgetLayout {
  pinned: ReadonlySet<DashboardWidgetId>;
  open: ReadonlySet<DashboardWidgetId>;
  toggle(id: DashboardWidgetId): void;
}

export const WidgetLayoutContext = createContext<WidgetLayout | null>(null);

const CHIP =
  "relative order-1 flex min-h-11 min-w-0 items-center justify-center gap-2 overflow-hidden rounded-card border border-line bg-card px-2 text-sm font-bold text-text-secondary tabular-nums";

interface ChipContentProps {
  Icon: LucideIcon;
  label: string;
  value: string;
  /** Postęp 0–100: pasek na dole znacznika. */
  progress?: number;
  /** Cel przekroczony albo wartość poza normą. */
  warn?: boolean;
}

function ChipContent({ Icon, label, value, progress, warn }: Readonly<ChipContentProps>) {
  return (
    <>
      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="sr-only">{label}: </span>
      <span className="truncate">{value}</span>
      {progress !== undefined && (
        <span
          aria-hidden="true"
          data-progress
          className={`absolute bottom-0 left-0 h-1 ${warn ? "bg-warning" : "bg-(--theme-fill)"}`}
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      )}
    </>
  );
}

export function WidgetChip(props: Readonly<ChipContentProps>) {
  return (
    <div data-widget-chip title={props.label} className={CHIP}>
      <ChipContent {...props} />
    </div>
  );
}

interface WidgetShellProps extends ChipContentProps {
  id: DashboardWidgetId;
  children: React.ReactNode;
}

export default function WidgetShell({ id, children, ...chip }: Readonly<WidgetShellProps>) {
  const layout = useContext(WidgetLayoutContext);
  const panelId = useId();
  // Po zwinięciu lub rozwinięciu kliknięty przycisk znika – fokus przechodzi na ten, który go zastąpił.
  const refocus = useRef(false);

  if (!layout) return <>{children}</>;
  if (layout.pinned.has(id)) return <div className="order-2 min-w-0 basis-full *:mb-0!">{children}</div>;

  const toggle = () => {
    refocus.current = true;
    layout.toggle(id);
  };
  const takeFocus = (element: HTMLButtonElement | null) => {
    if (!element || !refocus.current) return;
    refocus.current = false;
    element.focus({ preventScroll: true });
  };

  if (!layout.open.has(id)) {
    return (
      <button
        key="chip"
        ref={takeFocus}
        type="button"
        data-widget-chip
        onClick={toggle}
        aria-expanded={false}
        title={chip.label}
        className={`${CHIP} transition-colors hover:border-line-strong hover:text-text`}
      >
        <ChipContent {...chip} />
      </button>
    );
  }

  return (
    <div key="panel" className="order-2 flex min-w-0 basis-full items-stretch gap-2">
      <div id={panelId} className="min-w-0 flex-1 *:mb-0! *:h-full">
        {children}
      </div>
      <button
        ref={takeFocus}
        type="button"
        onClick={toggle}
        aria-expanded={true}
        aria-controls={panelId}
        aria-label={`Zwiń: ${chip.label}`}
        title={`Zwiń: ${chip.label}`}
        className="flex w-11 shrink-0 items-center justify-center rounded-card border border-line bg-card text-text-secondary transition-colors hover:border-line-strong hover:text-text"
      >
        <ChevronUp className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
