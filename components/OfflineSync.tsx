// components/OfflineSync.tsx
//
// Wysyła zapisy z kolejki offline zalogowanej osoby: po starcie aplikacji
// i po każdym odzyskaniu połączenia. Wynik ogłasza toastem, a listy, których
// dotyczyły zapisy, odświeżają się po zdarzeniu OFFLINE_SYNCED_EVENT.
// Tak samo dokańcza usunięcia przerwane zamknięciem aplikacji lub brakiem sieci (lib/pendingDeletes.ts).

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { flushQueue } from "@/lib/offlineQueue";
import { replayStoredDeletes } from "@/lib/pendingDeletes";
import { finishDeleteJob } from "@/lib/deleteJobs";
import { triggerSlackSync } from "@/hooks/db/useSlackTasks";
import { useRetry } from "@/hooks/useRetry";
import { DELETE_DEFERRED_EVENT, OFFLINE_SYNCED_EVENT } from "@/config/storage";

export default function OfflineSync() {
  const { user, supabase } = useAuth();
  const { toast } = useToast();
  const running = useRef(false);
  const userId = user?.id;
  const withRetry = useRetry();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const sync = async () => {
      if (running.current || !navigator.onLine) return;
      running.current = true;
      try {
        const { sent, dropped } = await flushQueue(supabase, userId);
        if (sent > 0) {
          toast.success(
            sent === 1 ? "Wysłano zapis wykonany bez sieci." : `Wysłano zapisy wykonane bez sieci: ${sent}.`
          );
          globalThis.dispatchEvent(new CustomEvent(OFFLINE_SYNCED_EVENT));
        }
        if (dropped > 0) {
          toast.error(
            dropped === 1
              ? "Jednego zapisu wykonanego bez sieci nie udało się zapisać, dodaj go ponownie."
              : `Nie udało się zapisać ${dropped} zapisów wykonanych bez sieci, dodaj je ponownie.`
          );
        }
      } finally {
        running.current = false;
      }
    };

    const onOnline = () => {
      void sync();
    };
    onOnline();
    globalThis.addEventListener("online", onOnline);
    return () => globalThis.removeEventListener("online", onOnline);
  }, [userId, supabase, toast]);

  useEffect(() => {
    if (!userId) return;
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finishDeletes = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        const { done, failed, retryIn } = await replayStoredDeletes(userId, (job) =>
          finishDeleteJob(job, { supabase, userId, withRetry })
        );
        if (done.some(({ job }) => job.kind === "row" && job.table === "tasks")) triggerSlackSync();
        if (failed.length > 0) {
          toast.error(
            failed.length === 1
              ? "Nie udało się dokończyć usunięcia jednego wpisu. Wrócił na listę."
              : `Nie udało się dokończyć usunięć: ${failed.length}. Wpisy wróciły na listy.`
          );
          void queryClient.invalidateQueries();
        }
        clearTimeout(timer);
        if (retryIn !== null) timer = setTimeout(() => void finishDeletes(), retryIn);
      } finally {
        busy = false;
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void finishDeletes();
    };
    const onWake = () => void finishDeletes();
    onWake();
    globalThis.addEventListener("online", onWake);
    globalThis.addEventListener(DELETE_DEFERRED_EVENT, onWake);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      globalThis.removeEventListener("online", onWake);
      globalThis.removeEventListener(DELETE_DEFERRED_EVENT, onWake);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, supabase, toast, withRetry, queryClient]);

  return null;
}
