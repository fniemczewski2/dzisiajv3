// components/settings/SettingsCard.tsx
//
// Wspólna karta ustawień: nagłówek z ikoną, opis, miejsce na przycisk po prawej i treść. Gdy tytuł karty
// powtarza tytuł podstrony, nagłówek karty zostaje tylko dla czytników ekranu.

import React, { createContext, useContext, useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Tytuł bieżącej podstrony Ustawień. */
export const SettingsPageTitle = createContext<string | null>(null);

interface HeaderProps {
  headingId: string;
  title: string;
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
}

export function SettingsHeader({ headingId, title, icon: Icon, description, actions }: Readonly<HeaderProps>) {
  const repeated = useContext(SettingsPageTitle) === title;
  const heading = (
    <h2 id={headingId} className={repeated ? "sr-only" : "section-title flex items-center gap-2"}>
      {Icon && !repeated && <Icon className="h-5 w-5 text-primary" aria-hidden="true" />}
      {title}
    </h2>
  );
  if (repeated && !description && !actions) return heading;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        {heading}
        {description && <p className={`text-sm text-text-secondary ${repeated ? "" : "mt-1"}`}>{description}</p>}
      </div>
      {actions}
    </div>
  );
}

interface CardProps extends Omit<HeaderProps, "headingId"> {
  id?: string;
  children: ReactNode;
}

export default function SettingsCard({ id, children, ...header }: Readonly<CardProps>) {
  const headingId = useId();
  return (
    <section id={id} aria-labelledby={headingId} className="form-card mb-4 max-w-3xl">
      <SettingsHeader headingId={headingId} {...header} />
      {children}
    </section>
  );
}

/** Przycisk pokazujący szczegóły techniczne karty. */
export function DetailsToggle({ open, onToggle }: Readonly<{ open: boolean; onToggle: () => void }>) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="min-h-11 shrink-0 text-xs font-bold text-primary transition-colors hover:text-primary-strong"
    >
      {open ? "Ukryj tech." : "Techniczne"}
    </button>
  );
}
