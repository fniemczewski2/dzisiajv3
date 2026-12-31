// hooks/useUndoableDelete.ts
//
// Usuwanie w całej aplikacji: pytanie o potwierdzenie, zniknięcie wiersza z ekranu, toast z „Cofnij”
// i dopiero po oknie na cofnięcie – usunięcie z bazy (lib/pendingDeletes.ts). Usunięcie jest opisane danymi
// (`job`), więc dokończy je też następne uruchomienie aplikacji.

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { runDeleteJob, type DeleteJob } from "@/lib/deleteJobs";
import { NotSignedInError } from "@/lib/errors";
import { isNetworkError } from "@/lib/networkError";
import { cancelPendingDelete, schedulePendingDelete } from "@/lib/pendingDeletes";
import { undoOptions } from "@/lib/undo";
import type { ConfirmOptions } from "@/types/toasts";

export interface UndoableDelete {
  /** Klucz wiersza; przy identyfikatorach liczbowych z przedrostkiem tabeli. */
  key: string;
  /** Treść pytania; null – pytanie zadano wcześniej. */
  question: string | null;
  confirmOptions?: ConfirmOptions;
  done: string;
  failed: string | ((error: unknown) => string);
  /** Zdejmuje wiersz z ekranu. */
  hide: () => void;
  /** Przywraca wiersz na ekran (cofnięcie albo błąd zapisu). */
  restore: () => void;
  /** Usunięcie w bazie, Storage lub przez API (lib/deleteJobs.ts). */
  job: DeleteJob;
  /** Po udanym usunięciu w tej karcie (np. synchronizacja, pamięć zapytań). */
  onCommitted?: () => void;
}

export function useUndoableDelete() {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const withRetry = useRetry();
  const queryClient = useQueryClient();

  return useCallback(
    async (options: UndoableDelete): Promise<boolean> => {
      const { key, question, confirmOptions, done, failed, hide, restore, job, onCommitted } = options;
      if (!userId) throw new NotSignedInError();
      if (question !== null && !(await toast.confirm(question, confirmOptions))) return false;

      hide();
      const hiddenAt = Date.now();

      schedulePendingDelete({ key, userId, job }, async () => {
        try {
          await runDeleteJob(job, { supabase, userId, withRetry });
        } catch (error) {
          // Bez sieci wpis zostaje ukryty, a usunięcie dokończy OfflineSync.
          if (isNetworkError(error)) {
            if (document.visibilityState === "visible")
              toast.info("Brak połączenia. Usunięcie dokończy się, gdy wróci sieć.");
            throw error;
          }
          restore();
          toast.error(typeof failed === "function" ? failed(error) : failed, { cause: error });
          throw error;
        }
        onCommitted?.();
      });

      toast.success(
        done,
        undoOptions(() => {
          if (!cancelPendingDelete(key)) {
            toast.info("Nie można już cofnąć usunięcia.");
            return;
          }
          // Widoki pobrane w trakcie okna nie mają tego wiersza – pobiorą się ponownie.
          void queryClient.invalidateQueries({ predicate: (query) => query.state.dataUpdatedAt > hiddenAt });
          restore();
        })
      );
      return true;
    },
    [supabase, userId, toast, withRetry, queryClient]
  );
}
