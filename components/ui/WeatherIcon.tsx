// components/ui/WeatherIcon.tsx
//
// Ikona pogody dla kodu WMO (Open-Meteo). Jedno miejsce dla paska górnego, strony pogody i briefingu dnia,
// żeby ten sam kod nie dawał różnych ikon w różnych widokach.

import React from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from "lucide-react";

interface Entry {
  Icon: LucideIcon;
  /** Klasa koloru z palety aplikacji. */
  tone: string;
  label: string;
}

/** Kod WMO → ikona, kolor i opis (opis trafia do czytnika ekranu). */
export function weatherVisual(code: number): Entry {
  if (code <= 1) return { Icon: Sun, tone: "text-warning", label: "Słonecznie" };
  if (code === 2) return { Icon: CloudSun, tone: "text-warning", label: "Częściowe zachmurzenie" };
  if (code <= 3) return { Icon: Cloud, tone: "text-text-muted", label: "Pochmurno" };
  if (code <= 48) return { Icon: CloudFog, tone: "text-text-muted", label: "Mgła" };
  if (code <= 67) return { Icon: CloudDrizzle, tone: "text-info", label: "Mżawka" };
  if (code <= 77) return { Icon: CloudSnow, tone: "text-info", label: "Śnieg" };
  if (code <= 82) return { Icon: CloudRain, tone: "text-primary", label: "Deszcz" };
  if (code <= 86) return { Icon: CloudSnow, tone: "text-info", label: "Śnieg" };
  return { Icon: CloudLightning, tone: "text-warning", label: "Burza" };
}

interface Props {
  code: number;
  className?: string;
  /** true – obok ikony idzie opis dla czytnika ekranu; false – ikona jest tylko ozdobą przy tekście. */
  labelled?: boolean;
}

export default function WeatherIcon({ code, className = "", labelled = false }: Readonly<Props>) {
  const { Icon, label } = weatherVisual(code);
  const icon = <Icon className={className} aria-hidden="true" />;
  if (!labelled) return icon;
  return (
    <>
      {icon}
      <span className="sr-only">{label}</span>
    </>
  );
}
