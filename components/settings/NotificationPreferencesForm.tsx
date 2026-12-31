// components/settings/NotificationPreferencesForm.tsx

import React, { useState } from "react";
import { useSettings } from "@/hooks/db/useSettings";
import NotificationHours from "./NotificationHours";
import { ToggleSwitch } from "@/components/ui/CommonButtons";
import {
  Sun,
  Clock,
  Calendar,
  Droplet,
  CheckSquare,
  Moon,
  Users,
  Gift,
  Coins,
  ListChecks,
  BellRing,
  Mail,
  CalendarCheck,
  Heart,
  ShoppingCart,
  ListTodo,
  TrainFront,
  Footprints,
  Wallet,
} from "lucide-react";

export default function NotificationPreferences() {
  const { settings, updateSettings } = useSettings();
  const [isUpdating, setIsUpdating] = useState(false);

  if (!settings) return null;

  const handleToggle = async (key: string, currentValue: boolean) => {
    setIsUpdating(true);
    await updateSettings({ [key]: !currentValue }, { undo: true });
    setIsUpdating(false);
  };

  const notifOptions = [
    {
      key: "notif_morning_brief",
      label: "Poranny briefing",
      description: "O godzinie z sekcji Briefing dnia: zadania, zaległe, rachunki, pociągi",
      icon: Sun,
    },
    {
      key: "notif_tasks",
      label: "Nadchodzące zadania",
      description: "5 minut przed zadaniem na planie dnia",
      icon: Clock,
    },
    {
      key: "notif_events",
      label: "Wydarzenia z kalendarza",
      description: "5 min, 1 dzień i 7 dni przed wydarzeniem",
      icon: Calendar,
    },
    { key: "notif_water", label: "Nawodnienie", description: "Od 9:00 do 18:00, gdy brakuje do planu", icon: Droplet },
    { key: "notif_habits", label: "Codzienne nawyki", description: "Przypomnienie o nawykach", icon: CheckSquare },
    {
      key: "notif_evening",
      label: "Wieczorny briefing",
      description: "O godzinie z sekcji Briefing dnia: podsumowanie i/lub plan na jutro",
      icon: Moon,
    },
    {
      key: "notif_birthdays",
      label: "Urodziny i imieniny",
      description: "W dniu oraz 1 i 7 dni wcześniej",
      icon: Gift,
    },
    {
      key: "notif_contact",
      label: "Przypomnienia o kontakcie",
      description: "Zgodnie z ustawionym priorytetem",
      icon: Users,
    },
    { key: "notif_bills", label: "Płatności rachunków", description: "W dniu terminu płatności", icon: Coins },
    {
      key: "notif_trains",
      label: "Pociągi",
      description: "60 i 15 min przed odjazdem: peron, opóźnienie, odwołanie",
      icon: TrainFront,
    },
    {
      key: "notif_steps",
      label: "Kroki",
      description: "W wybranych godzinach, gdy brakuje do celu",
      icon: Footprints,
    },
    {
      key: "notif_spending",
      label: "Limit wydatków",
      description: "W wybranych godzinach, gdy limit dnia przekroczony",
      icon: Wallet,
    },
    {
      key: "notif_day_schema",
      label: "Schemat dnia",
      description: "Dla wpisów schematu z włączonym powiadomieniem",
      icon: ListChecks,
    },
    {
      key: "notif_reminders",
      label: "Przypomnienia przy zadaniach",
      description: "O godzinach ustawionych ręcznie przy zadaniu",
      icon: BellRing,
    },
    {
      key: "notif_letters",
      label: "Terminy odpowiedzi na pisma",
      description: "W dniu terminu",
      icon: Mail,
    },
    {
      key: "notif_polls",
      label: "Ankiety terminów",
      description: "Po 72h od utworzenia",
      icon: CalendarCheck,
    },
    {
      key: "notif_shared_lists",
      label: "Wspólne listy zakupów",
      description: "Gdy ktoś doda lub usunie pozycje na liście, którą dzielisz (zbiorczo)",
      icon: ShoppingCart,
    },
    {
      key: "notif_shared_tasks",
      label: "Zadania udostępnione mi",
      description: "Gdy ktoś przydzieli mi zadanie",
      icon: ListTodo,
    },
    {
      key: "notif_shared_events",
      label: "Wydarzenia udostępnione mi",
      description: "Gdy ktoś udostępni mi wydarzenie",
      icon: Calendar,
    },
    {
      key: "notif_love",
      label: "Serduszka",
      description: "Wiadomości od osób zaufanych",
      icon: Heart,
    },
  ];

  return (
    <div className="space-y-2">
      {notifOptions.map(({ key, label, description, icon: Icon }) => {
        const isActive = settings[key as keyof typeof settings] !== false;
        return (
          <div key={key} className="flex items-center justify-between gap-4 rounded-xl p-3 transition-colors">
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-xl border border-line bg-surface p-2 text-text">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-text sm:text-base">{label}</p>
                <p className="mt-0.5 max-w-62.5 text-xs leading-snug text-text-muted sm:max-w-full sm:text-sm">
                  {description}
                </p>
              </div>
            </div>
            <ToggleSwitch
              id={key}
              label={label}
              checked={isActive}
              disabled={isUpdating}
              onChange={() => void handleToggle(key, isActive)}
            />
          </div>
        );
      })}

      <NotificationHours />
    </div>
  );
}
