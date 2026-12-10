// lib/server/trainNotify.ts
//
// Logika powiadomień o pociągach: które przejazdy sprawdzić i co napisać.
// Czysta część (bez zapytań), żeby dało się ją przetestować bez PKP PLK i Supabase.

/** Wyprzedzenia powiadomień w minutach: pierwsze z peronem, drugie tuż przed odjazdem. */
export const TRAIN_LEADS_MIN = [60, 15] as const;
export type TrainLead = (typeof TRAIN_LEADS_MIN)[number];

/** Tolerancja dopasowania do wyprzedzenia – cron chodzi co 15 minut. */
const WINDOW_MIN = 8;

/** Ile przejazdów sprawdzamy w jednym przebiegu (limit zapytań do PKP PLK). */
export const MAX_TRAINS_PER_RUN = 20;

export interface TrainToCheck {
  id: string;
  user_id: string;
  train_number: string;
  train_name: string | null;
  date: string;
  departure_time: string;
  from_station: string;
  to_station: string;
}

/** Minuty od północy z zapisu „HH:MM(:SS)”; -1 dla zapisu nieczytelnego. */
export function minutesOfDay(time: string): number {
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Wyprzedzenie, które wypada teraz dla tego przejazdu; null, gdy żadne nie pasuje.
 * Liczymy w minutach doby czasu polskiego – tak samo zapisana jest godzina odjazdu.
 */
export function leadFor(train: TrainToCheck, nowMinutes: number): TrainLead | null {
  const departure = minutesOfDay(train.departure_time);
  if (departure < 0) return null;
  const toDeparture = departure - nowMinutes;
  for (const lead of TRAIN_LEADS_MIN) {
    if (Math.abs(toDeparture - lead) <= WINDOW_MIN) return lead;
  }
  return null;
}

export interface TrainStatusSummary {
  delay: number;
  platform: string;
  status: string;
}

export interface TrainNotice {
  title: string;
  message: string;
}

const hasPlatform = (platform: string) => platform.trim() !== "" && platform !== "-";

/**
 * Treść powiadomienia; null, gdy nie ma czego powiedzieć (brak danych z PKP PLK przy
 * pierwszym wyprzedzeniu – nie zawracamy głowy komunikatem „brak danych”).
 */
export function trainNotice(train: TrainToCheck, status: TrainStatusSummary, lead: TrainLead): TrainNotice | null {
  const route = `${train.from_station} - ${train.to_station}`;
  const suffix = train.train_name ? ` ${train.train_name}` : "";
  const name = `${train.train_number}${suffix}`;

  if (status.status === "Odwołany") {
    return { title: `Odwołany: ${name}`, message: `${route}, odjazd ${train.departure_time}.` };
  }

  const parts: string[] = [`Odjazd ${train.departure_time}`];
  if (status.delay > 0) parts[0] = `Odjazd ${train.departure_time}, opóźnienie ${status.delay} min`;
  if (hasPlatform(status.platform)) parts.push(`peron ${status.platform}`);

  const known = status.delay > 0 || hasPlatform(status.platform);
  if (!known && lead === 60) return null;

  return { title: `Za ${lead} min: ${name}`, message: `${parts.join(", ")}. ${route}.` };
}
