// hooks/db/useDailyOverrides.ts

import { useQueryState } from "@/hooks/useQueryState";
import { NotSignedInError } from "@/lib/errors";
import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { isAbortError } from "@/lib/abortUtils";
import { DailyOverride } from "@/types/schemas";
import { useLatestRef } from "@/hooks/useLatestRef";

const NO_OVERRIDES: DailyOverride[] = [];

export function useDailyOverrides(dateStr: string) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const withRetry = useRetry();
  const [loading, setLoading] = useState(false);

  const queryOverrides = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<DailyOverride[]> => {
      if (!userId) throw new NotSignedInError();
      try {
        const { data, error } = await withRetry(
          () =>
            supabase
              .from("daily_overrides")
              .select("schema_id, new_time, is_hidden, carried_label")
              .eq("user_id", userId)
              .eq("date", dateStr)
              .abortSignal(signal),
          signal
        );
        if (error) throw error;
        return (data || []) as DailyOverride[];
      } catch (err) {
        if (!isAbortError(err)) toast.error("Błąd pobierania rutyn dnia.", { cause: err });
        throw err;
      }
    },
    [supabase, userId, dateStr, toast, withRetry]
  );
  const {
    data: overrides,
    setData: setOverrides,
    fetching,
    refetch: fetchOverrides,
  } = useQueryState<DailyOverride[]>({
    queryKey: ["daily-overrides", userId ?? null, dateStr],
    queryFn: queryOverrides,
    initial: NO_OVERRIDES,
    enabled: Boolean(userId),
  });
  // Rollback w writeOverride liczony z aktualnego stanu (wywołanie „Cofnij” z toastu ma starsze domknięcie).
  const overridesRef = useLatestRef(overrides);

  const hideSchema = useCallback(
    async (schemaId: string) => {
      if (!userId) {
        throw new NotSignedInError();
      }

      setLoading(true);
      const previous = overridesRef.current;
      setOverrides((prev) => {
        const existing = prev.find((o) => o.schema_id === schemaId);
        if (existing) {
          return prev.map((o) => (o.schema_id === schemaId ? { ...o, is_hidden: true } : o));
        }
        return [...prev, { schema_id: schemaId, is_hidden: true }];
      });

      try {
        const { data: existing } = await withRetry(() =>
          supabase
            .from("daily_overrides")
            .select("id")
            .eq("user_id", userId)
            .eq("date", dateStr)
            .eq("schema_id", schemaId)
            .maybeSingle()
        );

        const { error } = existing
          ? await withRetry(() => supabase.from("daily_overrides").update({ is_hidden: true }).eq("id", existing.id))
          : await withRetry(() =>
              supabase.from("daily_overrides").insert({
                user_id: userId,
                date: dateStr,
                schema_id: schemaId,
                is_hidden: true,
              })
            );

        if (error) throw error;
        toast.success("Ukryto rutynę");
      } catch {
        setOverrides(previous);
        toast.error("Błąd ukrywania rutyny.");
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, dateStr, toast, withRetry, setOverrides, overridesRef]
  );

  /**
   * Zapis nadpisania rutyny (przesunięcie albo przywrócenie stanu sprzed przesunięcia).
   * Zwraca true po udanym zapisie; błąd przywraca poprzedni stan i pokazuje toast.
   */
  const writeOverride = useCallback(
    async (schemaId: string, patch: { new_time: string | null; is_hidden: boolean }): Promise<boolean> => {
      if (!userId) {
        throw new NotSignedInError();
      }

      setLoading(true);
      const previous = overridesRef.current;
      setOverrides((prev) => {
        const existing = prev.find((o) => o.schema_id === schemaId);
        if (existing) {
          return prev.map((o) => (o.schema_id === schemaId ? { ...o, ...patch } : o));
        }
        return [...prev, { schema_id: schemaId, ...patch }];
      });

      try {
        const { data: existing } = await withRetry(() =>
          supabase
            .from("daily_overrides")
            .select("id")
            .eq("user_id", userId)
            .eq("date", dateStr)
            .eq("schema_id", schemaId)
            .maybeSingle()
        );

        const { error } = existing
          ? await withRetry(() => supabase.from("daily_overrides").update(patch).eq("id", existing.id))
          : await withRetry(() =>
              supabase.from("daily_overrides").insert({
                user_id: userId,
                date: dateStr,
                schema_id: schemaId,
                ...patch,
              })
            );

        if (error) throw error;
        return true;
      } catch {
        setOverrides(previous);
        toast.error("Błąd przenoszenia rutyny.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, dateStr, toast, withRetry, setOverrides, overridesRef]
  );

  /** Przesunięcie rutyny na newTime. Bez toastu sukcesu – potwierdzenie i „Cofnij” po stronie wywołującego. */
  const moveSchema = useCallback(
    (schemaId: string, newTime: string) => writeOverride(schemaId, { new_time: newTime, is_hidden: false }),
    [writeOverride]
  );

  /** Przywrócenie nadpisania sprzed przesunięcia (brak = godzina ze schematu). */
  const restoreSchema = useCallback(
    (schemaId: string, previous: DailyOverride | undefined) =>
      writeOverride(schemaId, {
        new_time: previous?.new_time ?? null,
        is_hidden: previous?.is_hidden ?? false,
      }),
    [writeOverride]
  );

  /**
   * Przeniesienie rutyny na następny dzień: wpis „carried-…” jutro i ukrycie dzisiaj.
   * Zwraca funkcję cofającą albo null, gdy zapis się nie udał.
   */
  const carryToNextDay = useCallback(
    async (schemaId: string, label: string, time: string): Promise<(() => Promise<boolean>) | null> => {
      if (!userId) throw new NotSignedInError();
      const nextDate = format(addDays(new Date(`${dateStr}T12:00:00`), 1), "yyyy-MM-dd");
      const carriedId = `carried-${crypto.randomUUID()}`;
      const before = overridesRef.current.find((o) => o.schema_id === schemaId);
      const refreshNext = () => queryClient.invalidateQueries({ queryKey: ["daily-overrides", userId, nextDate] });
      const removeCarried = async () => {
        const { error } = await supabase
          .from("daily_overrides")
          .delete()
          .eq("user_id", userId)
          .eq("date", nextDate)
          .eq("schema_id", carriedId);
        void refreshNext();
        return !error;
      };

      const { error } = await supabase.from("daily_overrides").insert({
        user_id: userId,
        date: nextDate,
        schema_id: carriedId,
        new_time: time,
        is_hidden: false,
        carried_label: label,
      });
      if (error) {
        toast.error("Błąd przenoszenia rutyny.", { cause: error });
        return null;
      }
      const hidden = await writeOverride(schemaId, { new_time: before?.new_time ?? null, is_hidden: true });
      if (!hidden) {
        await removeCarried();
        return null;
      }
      void refreshNext();

      return async () => {
        if (!(await removeCarried())) {
          toast.error("Nie udało się cofnąć przeniesienia.");
          return false;
        }
        return writeOverride(schemaId, {
          new_time: before?.new_time ?? null,
          is_hidden: before?.is_hidden ?? false,
        });
      };
    },
    [supabase, userId, dateStr, toast, queryClient, writeOverride, overridesRef]
  );

  return { overrides, loading, fetching, hideSchema, moveSchema, restoreSchema, carryToNextDay, fetchOverrides };
}
