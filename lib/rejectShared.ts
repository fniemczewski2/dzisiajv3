// lib/rejectShared.ts
//
// Odrzucenie udostępnionego zadania albo wydarzenia przez odbiorcę: znika z jego widoków, a właściciel widzi
// w opisie „Odrzucone przez: <e-mail>”. Całkowicie usunąć wpis może tylko właściciel.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ToastContextValue } from "@/types/toasts";

const COPY = {
  task: {
    question: "Odrzucić udostępnione zadanie? Zniknie z Twojej listy, a właściciel zobaczy dopisek w opisie.",
    done: "Odrzucono zadanie",
    failed: "Nie udało się odrzucić zadania.",
  },
  event: {
    question: "Odrzucić udostępnione wydarzenie (przy serii: wszystkie terminy)? Właściciel zobaczy dopisek w opisie.",
    done: "Odrzucono wydarzenie",
    failed: "Nie udało się odrzucić wydarzenia.",
  },
} as const;

interface Options {
  supabase: SupabaseClient;
  toast: Pick<ToastContextValue["toast"], "confirm" | "success" | "error">;
  kind: keyof typeof COPY;
  id: string;
}

/** Pyta o potwierdzenie i odrzuca wpis. Zwraca true, gdy baza go odpięła. */
export async function rejectSharedItem({ supabase, toast, kind, id }: Options): Promise<boolean> {
  const copy = COPY[kind];
  if (!(await toast.confirm(copy.question, { confirmLabel: "Odrzuć", cancelLabel: "Anuluj" }))) return false;
  const { data, error } = await supabase.rpc("reject_shared_item", { p_kind: kind, p_id: id });
  if (error || data !== true) {
    toast.error(copy.failed);
    return false;
  }
  toast.success(copy.done);
  return true;
}
