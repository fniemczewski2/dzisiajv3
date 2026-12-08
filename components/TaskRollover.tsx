// components/TaskRollover.tsx
//
// Przenosi niewykonane zadania z minionych dni na dzień dzisiejszy, gdy
// ustawienie „Przenoś zaległe zadania na dziś” jest włączone (settings.task_rollover).
// Przebieg raz na dobę: po starcie aplikacji i po powrocie do karty (aplikacja
// zostawiona otwarta przez noc). Pomijamy zadania cykliczne (mają własną siatkę
// terminów) i zadania rachunków stałych (termin płatności jest datą z rachunku).

import { useCallback, useEffect, useRef } from "react";
import { format } from "date-fns";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { useQueryClient } from "@tanstack/react-query";
import { USER_LOCAL_STORAGE_KEYS } from "@/config/storage";
import { UNDO_WINDOW_MS } from "@/config/timing";
import { groupByDueDate, rolloverMessage, rolloverStamp, type RolloverRow } from "@/lib/taskRollover";

export default function TaskRollover() {
  const { user, supabase } = useAuth();
  const { settings, fetching } = useSettings();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const running = useRef(false);

  const userId = user?.id;
  // Dopóki ustawienia się wczytują, obowiązują wartości domyślne (przełącznik włączony) –
  // czekamy, żeby nie przesunąć zadań osobie, która to wyłączyła.
  const enabled = !fetching && settings.task_rollover !== false;

  const run = useCallback(async () => {
    if (!userId || running.current || !navigator.onLine) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const stamp = rolloverStamp(userId, today);
    if (globalThis.localStorage?.getItem(USER_LOCAL_STORAGE_KEYS.taskRollover) === stamp) return;

    running.current = true;
    try {
      // Najpierw terminy sprzed zmiany – bez nich nie dałoby się cofnąć przeniesienia.
      const { data, error } = await supabase
        .from("tasks")
        .select("id, due_date")
        .eq("user_id", userId)
        .eq("status", "pending")
        .lt("due_date", today)
        .not("is_recurring", "is", true)
        .is("recurring_bill_id", null);
      if (error) throw error;

      const rows = (data ?? []) as RolloverRow[];
      // Dzień zapisujemy także wtedy, gdy nic nie było do przeniesienia – inaczej
      // każde wejście do aplikacji powtarzałoby zapytanie.
      globalThis.localStorage?.setItem(USER_LOCAL_STORAGE_KEYS.taskRollover, stamp);
      if (rows.length === 0) return;

      const ids = rows.map((row) => String(row.id));
      const { error: updateError } = await supabase.from("tasks").update({ due_date: today }).in("id", ids);
      if (updateError) throw updateError;

      await queryClient.invalidateQueries({ queryKey: ["tasks"] });

      const previous = groupByDueDate(rows);
      toast.info(rolloverMessage(rows.length), {
        durationMs: UNDO_WINDOW_MS,
        action: {
          label: "Cofnij",
          onClick: () => {
            void (async () => {
              for (const [dueDate, group] of previous) {
                const { error: undoError } = await supabase.from("tasks").update({ due_date: dueDate }).in("id", group);
                if (undoError) {
                  toast.error("Nie udało się cofnąć przeniesienia zadań.");
                  return;
                }
              }
              await queryClient.invalidateQueries({ queryKey: ["tasks"] });
            })();
          },
        },
      });
    } catch {
      // Brak sieci albo błąd zapisu: znacznik dnia zostaje, kolejna próba przy następnym wejściu.
      globalThis.localStorage?.removeItem(USER_LOCAL_STORAGE_KEYS.taskRollover);
    } finally {
      running.current = false;
    }
  }, [userId, supabase, queryClient, toast]);

  useEffect(() => {
    if (!userId || !enabled) return;
    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId, enabled, run]);

  return null;
}
