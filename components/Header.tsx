// components/Header.tsx

import { useIsClient } from "@/hooks/useIsClient";
import { useNow } from "@/hooks/useNow";
import { Bubbles, Flame } from "lucide-react";
import WeatherIcon from "./ui/WeatherIcon";
import { useRouter } from "next/router";
import { useWeather } from "../hooks/useWeather";
import { useAppStreak } from "../hooks/useAppStreak";

interface WeatherdetailsProps {
  currentTemp: number | null;
  weatherCode: number | null;
  airQuality: string | null;
}

export function WeatherDetails({ currentTemp, weatherCode, airQuality }: Readonly<WeatherdetailsProps>) {
  const router = useRouter();

  if (currentTemp != null && weatherCode != null) {
    return (
      <button
        onClick={() => router.push("/weather")}
        type="button"
        title={airQuality ? `Smog: ${airQuality}` : undefined}
        className="-m-1.5 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 transition-colors hover:bg-(--header-hover)"
      >
        {/* Nazwa dostępna powstaje z widocznego tekstu i dopisków dla czytnika (WCAG 2.5.3 Etykieta w nazwie):
            aria-label zastępowałby widoczny tekst, przez co sterowanie głosem nie trafiałoby w ten przycisk. */}
        <span className="sr-only">Pogoda, teraz</span>
        {airQuality && (
          <>
            <Bubbles className="h-5 w-5 text-warning sm:h-6 sm:w-6" aria-hidden="true" />
            <span className="sr-only">Smog: {airQuality}.</span>
          </>
        )}
        <span className="flex items-center gap-1.5 text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
          <WeatherIcon code={weatherCode} className="h-5 w-5 text-(--header-accent) sm:h-6 sm:w-6" />
          <span>{currentTemp}°</span>
        </span>
        <span className="sr-only">stopni Celsjusza. Otwórz pełną prognozę</span>
      </button>
    );
  }

  return null;
}

export default function Header() {
  const router = useRouter();
  const now = useNow(1000);
  const isClient = useIsClient();
  const currentTime = isClient ? now.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }) : "";
  const { forecast, air, loading: weatherLoading } = useWeather();
  const streak = useAppStreak();

  const currentTemp = forecast?.current_weather?.temperature ?? null;
  const weatherCode = forecast?.current_weather?.weathercode ?? null;

  let airQuality = null;
  if (air?.hourly && (air.hourly.pm10[0] > 45 || air.hourly.pm2_5[0] > 15)) {
    airQuality =
      air.hourly.pm2_5[0] - 15 > air.hourly.pm10[0] - 45
        ? `${air.hourly.pm2_5[0]} µg/m³ PM2.5`
        : `${air.hourly.pm10[0]} µg/m³ PM10`;
  }

  return (
    <header className="w-full max-w-[1600px] border-b border-line px-1 pt-1 pb-3 text-(--header-fg) sm:px-2 sm:pt-2 sm:pb-3">
      <div className="flex w-full items-center justify-between">
        <button
          onClick={() => router.push("/calendar?reset=true")}
          className="-m-1.5 flex min-h-11 min-w-0 cursor-pointer items-center rounded-xl px-2.5 py-1 transition-colors hover:bg-(--header-hover)"
          type="button"
        >
          <span
            className="text-3xl leading-none font-bold tracking-tight tabular-nums sm:text-4xl"
            suppressHydrationWarning
          >
            {currentTime}
          </span>
          <span className="sr-only">Otwórz kalendarz</span>
        </button>

        <div>
          {streak !== null && streak > 0 && (
            <p
              className="inline-flex items-center font-semibold text-warning tabular-nums md:text-xl"
              title="Kolejne dni korzystania z aplikacji"
            >
              <Flame className="h-5 w-5 sm:h-8 sm:w-8" aria-hidden="true" />
              <span className="sr-only">Seria: </span>
              {streak}
              <span className="sr-only">dni korzystania z rzędu</span>
            </p>
          )}
        </div>

        {isClient &&
          (weatherLoading ? (
            <output aria-label="Ładowanie pogody" className="flex items-center">
              <span className="block h-7 w-20 animate-pulse rounded-lg bg-(--header-hover)" />
            </output>
          ) : (
            <WeatherDetails currentTemp={currentTemp} weatherCode={weatherCode} airQuality={airQuality} />
          ))}
      </div>
    </header>
  );
}
