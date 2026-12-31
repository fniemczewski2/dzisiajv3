// hooks/db/useMailPixels.ts
//
// Wysłane wiadomości z pikselem śledzącym (tabela mail_pixels): odczyt własnych wpisów i usunięcie wpisu.
// Wiersz zakłada serwer przy wysyłce (pages/api/letters/send.ts), licznik otwarć podbija endpoint piksela –
// przeglądarka tylko czyta i kasuje.

import { useCallback } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { restoreAt } from "@/lib/undo";
import { useQueryState } from "@/hooks/useQueryState";
import { cols } from "@/lib/db/columns";
import { MAIL_PIXELS_LISTED } from "@/config/limits";
import type { MailPixel } from "@/lib/mail/types";

const EMPTY: MailPixel[] = [];

export function useMailPixels() {
  const { supabase, user } = useAuth();
  const deleteWithUndo = useUndoableDelete();
  const userId = user?.id;

  const { data, setData, fetching, refetch } = useQueryState<MailPixel[]>({
    queryKey: ["mail-pixels", userId ?? null],
    enabled: Boolean(userId),
    initial: EMPTY,
    queryFn: async ({ signal }) => {
      const { data: rows, error } = await supabase
        .from("mail_pixels")
        .select(cols("mail_pixels"))
        .eq("user_id", userId as string)
        .order("created_at", { ascending: false })
        .limit(MAIL_PIXELS_LISTED)
        .abortSignal(signal);
      if (error) throw error;
      return (rows ?? []) as unknown as MailPixel[];
    },
  });

  const removePixel = useCallback(
    async (id: string) => {
      const index = data.findIndex((r) => r.id === id);
      const removed = data[index];
      await deleteWithUndo({
        key: id,
        question: "Usunąć wpis śledzenia? Dalsze otwarcia nie będą liczone.",
        done: "Usunięto wpis śledzenia",
        failed: "Nie udało się usunąć wpisu.",
        hide: () => setData((rows) => rows.filter((r) => r.id !== id)),
        restore: () => {
          if (removed) setData((rows) => restoreAt(rows, index, removed, (r) => r.id === id));
        },
        job: { kind: "row", table: "mail_pixels", match: { id: id } },
      });
    },
    [data, setData, deleteWithUndo]
  );

  return { pixels: data, fetching, removePixel, refetchPixels: refetch };
}
