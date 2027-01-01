// config/settingsSections.ts
//
// Spis podstron Ustawień (`/settings/<id>`): tytuł, ikona i opis na liście głównej oraz mapowanie dawnych
// kotwic `/settings#…` na podstrony.

import {
  ArrowUpDown,
  Bell,
  Calendar,
  Coins,
  Download,
  Gavel,
  HeartPulse,
  KeyRound,
  ListChecks,
  ListTodo,
  MapPin,
  MessageSquareShare,
  NotebookPen,
  ScrollText,
  Settings2,
  Sun,
  Tag,
  TrainFront,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface SettingsPageInfo {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const SETTINGS_GROUPS: ReadonlyArray<{ title: string; pages: readonly SettingsPageInfo[] }> = [
  {
    title: "Aplikacja",
    pages: [
      { id: "ogolne", title: "Ogólne", description: "Widok główny, motyw, moduły", icon: Settings2 },
      { id: "powiadomienia", title: "Powiadomienia", description: "Rodzaje i godziny powiadomień", icon: Bell },
      { id: "briefing", title: "Briefing dnia", description: "Karta poranna i wieczorna", icon: Sun },
      { id: "sortowanie", title: "Sortowanie", description: "Kolejność na listach", icon: ArrowUpDown },
    ],
  },
  {
    title: "Moduły",
    pages: [
      { id: "zadania", title: "Zadania", description: "Widoczność, przenoszenie, kategorie", icon: ListTodo },
      { id: "nawyki", title: "Nawyki i plan dnia", description: "Znaczniki, nawyki, nastrój", icon: ListChecks },
      { id: "zdrowie", title: "Zdrowie", description: "Cele wody i kroków, zgoda na dane", icon: HeartPulse },
      { id: "finanse", title: "Finanse", description: "Wydatki dnia, limit, raport", icon: Coins },
      { id: "ceny", title: "Ceny produktów", description: "Import paragonów i CSV", icon: Tag },
      { id: "raporty", title: "Szablony PDF", description: "Wygląd protokołów", icon: ScrollText },
    ],
  },
  {
    title: "Integracje",
    pages: [
      { id: "obsidian", title: "Obsidian", description: "Vault w OneDrive lub Google Drive", icon: NotebookPen },
      { id: "slack", title: "Slack Lists", description: "Synchronizacja zadań", icon: MessageSquareShare },
      { id: "api", title: "API Skróty", description: "Token dla Skrótów iOS", icon: KeyRound },
      { id: "webcal", title: "Kanał kalendarza", description: "Subskrypcja WebCal (.ics)", icon: Calendar },
      { id: "bilety", title: "Bilety z poczty", description: "Adres do przekierowania biletów", icon: TrainFront },
      { id: "pisma-poczta", title: "Pisma z poczty", description: "Adres do dosyłania pism", icon: Gavel },
    ],
  },
  {
    title: "Konto i dane",
    pages: [
      { id: "konto", title: "Konto", description: "Wylogowanie i usunięcie konta", icon: User },
      { id: "udostepnianie", title: "Udostępnianie", description: "Zaufane osoby i udostępnione listy", icon: Users },
      { id: "lokalizacja", title: "Lokalizacja", description: "Pozycja dla pogody i przystanków", icon: MapPin },
      { id: "kopia", title: "Kopia danych", description: "Pobranie wszystkich danych", icon: Download },
    ],
  },
];

export const SETTINGS_PAGES: readonly SettingsPageInfo[] = SETTINGS_GROUPS.flatMap((group) => group.pages);

/** Dawna kotwica `/settings#…` (zakładki, starsze odnośniki) → adres podstrony; null = zostań na liście. */
export function legacySettingsHref(hash: string): string | null {
  const anchor = hash.replace(/^#/, "");
  const aliases: Record<string, string> = { integracje: "zdrowie", "modules-heading": "ogolne" };
  const id = aliases[anchor] ?? anchor;
  return SETTINGS_PAGES.some((page) => page.id === id) ? `/settings/${id}` : null;
}
