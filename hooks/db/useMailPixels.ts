// hooks/db/useMailPixels.ts
//
// Wysłane wiadomości z pikselem śledzącym (tabela mail_pixels): odczyt własnych wpisów i usunięcie wpisu.
// Wiersz zakłada serwer przy wysyłce (pages/api/letters/send.ts), licznik otwarć podbija endpoint piksela –
// przeglądarka tylko czyta i kasuje.

import { useCallback } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { cols } from "@/lib/db/columns";
import { MAIL_PIXELS_LISTED } from "@/config/limits";
import type { MailPixel } from "@/lib/mail/types";

const EMPTY: MailPixel[] = [];

export function useMailPixels() {
  const { supabase, user } = useAuth();
  const { toast } = useToast();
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
      const ok = await toast.confirm("Usunąć wpis śledzenia? Dalsze otwarcia nie będą liczone.");
      if (!ok) return;
      const previous = data;
      setData((rows) => rows.filter((r) => r.id !== id));
      const { error } = await supabase.from("mail_pixels").delete().eq("id", id);
      if (error) {
        setData(previous);
        toast.error("Nie udało się usunąć wpisu.", { cause: error });
      }
    },
    [data, setData, supabase, toast]
  );

  return { pixels: data, fetching, removePixel, refetchPixels: refetch };
}
