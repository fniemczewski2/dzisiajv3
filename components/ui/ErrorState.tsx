// components/ui/ErrorState.tsx
//
// Blok błędu pobierania danych w widoku: komunikat (brak sieci – jeden w całej aplikacji) i „Spróbuj ponownie”.

import { RotateCcw, TriangleAlert, WifiOff } from "lucide-react";
import { errorMessage, OFFLINE_MESSAGE } from "@/lib/networkError";

interface Props {
  message: string;
  /** Przyczyna – pozwala rozpoznać brak sieci. */
  cause?: unknown;
  onRetry?: () => void;
}

export default function ErrorState({ message, cause, onRetry }: Readonly<Props>) {
  const text = errorMessage(message, cause);
  const Icon = text === OFFLINE_MESSAGE ? WifiOff : TriangleAlert;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-card border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="min-w-40 flex-1 font-medium">{text}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-danger-line bg-card px-3 font-semibold text-text-secondary transition-colors hover:text-text"
        >
          Spróbuj ponownie
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
