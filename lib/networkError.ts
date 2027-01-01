// lib/networkError.ts
//
// Jeden komunikat o braku sieci w całej aplikacji: toasty (ToastProvider) i bloki błędu (ErrorState).

import { isOffline } from "@/lib/offlineQueue";

export const OFFLINE_MESSAGE = "Brak połączenia z internetem. Spróbuj ponownie, gdy wróci sieć.";

// Chrome/Edge, Firefox i Safari opisują nieudane żądanie różnie; Supabase zwraca ten tekst w `message`.
const NETWORK_ERROR = /failed to fetch|networkerror|network request failed|load failed|network connection was lost/i;
/** Komunikat o nieudanej operacji – w odróżnieniu od walidacji („Podaj nazwę…”), która działa bez sieci. */
const FAILURE = /^(błąd|nie udało się)/i;

/** Komunikat o nieudanym pobraniu (nie zapisie) – kilka naraz łączy ToastProvider. */
const LOAD_FAILURE = /^(błąd (podczas )?(pobierania|ładowania)|nie udało się pobrać)/i;
export const LOAD_FAILURES_MESSAGE = "Nie udało się pobrać części danych.";

export function isLoadFailure(message: string): boolean {
  return LOAD_FAILURE.test(message);
}

export function isNetworkError(error: unknown): boolean {
  const message = (error as { message?: unknown } | null | undefined)?.message;
  return typeof message === "string" && NETWORK_ERROR.test(message);
}

/** Treść dla użytkownika: brak sieci zastępuje komunikat modułu, pozostałe błędy zostają bez zmian. */
export function errorMessage(message: string, cause?: unknown): string {
  if (isNetworkError(cause)) return OFFLINE_MESSAGE;
  return isOffline() && FAILURE.test(message) ? OFFLINE_MESSAGE : message;
}
