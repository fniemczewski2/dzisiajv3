// lib/trainCompensation.ts
//
// Zadanie przypominające o wniosku o odszkodowanie za opóźniony pociąg. Czyste funkcje – wiersz zapisuje
// hooks/db/useTrains.ts, gdy po raz pierwszy odnotuje wynik przejazdu.
//
// Próg 60 minut bierze się z rozporządzenia (UE) 2021/782 (art. 19): od godziny opóźnienia przysługuje
// zwrot części ceny biletu. Zadanie jest przypomnieniem o złożeniu wniosku, a nie wyliczeniem kwoty –
// stawki zależą od długości opóźnienia i rodzaju biletu, więc tę część zostawiamy człowiekowi.

import { addDays, format } from "date-fns";
import { TRAIN_COMPENSATION_DELAY_MIN, TRAIN_COMPENSATION_DUE_DAYS } from "@/config/limits";

export interface DelayedTrain {
  trainNumber: string;
  trainName: string;
  date: string;
  from: string;
  to: string;
}

/** Czy opóźnienie uprawnia do wniosku (null i wartości ujemne to brak danych albo przyjazd przed czasem). */
export function qualifiesForCompensation(delayMinutes: number | null | undefined): boolean {
  return typeof delayMinutes === "number" && delayMinutes >= TRAIN_COMPENSATION_DELAY_MIN;
}

/** Tytuł zadania: pociąg, trasa i opóźnienie – tyle, ile potrzeba do wypełnienia wniosku. */
export function compensationTaskTitle(train: DelayedTrain, delayMinutes: number): string {
  const name = [train.trainNumber, train.trainName].filter(Boolean).join(" ").trim();
  return `Wniosek o odszkodowanie: ${name || "pociąg"} ${train.from} - ${train.to}, opóźnienie ${delayMinutes} min`;
}

/** Termin zadania: kilka dni po przejeździe, żeby wniosek nie czekał do końca terminu przewoźnika. */
export function compensationTaskDueDate(travelDate: string): string {
  const day = new Date(`${travelDate}T12:00:00`);
  if (Number.isNaN(day.getTime())) return travelDate;
  return format(addDays(day, TRAIN_COMPENSATION_DUE_DAYS), "yyyy-MM-dd");
}
