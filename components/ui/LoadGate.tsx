// components/ui/LoadGate.tsx
//
// Treść zależna od pobranych danych. Gdy pobranie się nie uda, zamiast „Brak…” i zer pokazuje błąd z ponowieniem.
// Bez `children` jest samym komunikatem nad częściowo wczytanym widokiem.

import type { ReactNode } from "react";
import { useLoadFailure } from "@/hooks/useLoadFailure";
import ErrorState from "./ErrorState";

interface Props {
  /** Nazwy zapytań: tabela (useCrudResource) albo pierwszy człon queryKey. */
  queries: readonly string[];
  /** Bez komunikatu błąd tylko ukrywa treść – opisuje go inny LoadGate na tym ekranie. */
  message?: string;
  children?: ReactNode;
}

export default function LoadGate({ queries, message, children }: Readonly<Props>) {
  const { failed, cause, retry } = useLoadFailure(queries);
  if (!failed) return children;
  return message ? <ErrorState message={message} cause={cause} onRetry={retry} /> : null;
}
