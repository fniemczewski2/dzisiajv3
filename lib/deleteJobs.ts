// lib/deleteJobs.ts
//
// Usunięcie zapisane jako dane (nie funkcja): po oknie na „Cofnij” wykonuje je ta karta, a gdy aplikacja została
// zamknięta lub zabrakło sieci – następne uruchomienie (lib/pendingDeletes.ts, components/OfflineSync.tsx).

import type { SupabaseClient } from "@supabase/supabase-js";
import { syncLinkedEventChange } from "@/lib/calendarExport";
import { createMailClient } from "@/lib/mail/client";

/** Pliki w Storage kasowane razem z wierszem. */
interface StoredFiles {
  bucket: string;
  paths: string[];
}

export type DeleteJob =
  | {
      kind: "row";
      table: string;
      /** Warunki `eq` – zawsze z kluczem wiersza. */
      match: Record<string, string | number>;
      /** Zero usuniętych wierszy to błąd (RLS odrzuca usunięcie bez komunikatu). */
      mustExist?: boolean;
      files?: StoredFiles;
    }
  | { kind: "files"; files: StoredFiles }
  | {
      kind: "event";
      event: { id: string; user_id?: string; google_event_id?: string | null; calendar_id?: string | null };
    }
  | { kind: "leaveShoppingList"; listId: string }
  | { kind: "mailMessage"; accountId: string; messageId: string; mailbox: boolean }
  | { kind: "mailInbox"; id: string }
  | { kind: "pollResponse"; pollId: string; responseId: string };

/** Kalendarz zewnętrzny odrzucił usunięcie – wydarzenie zostaje w aplikacji. */
export class RemoteCalendarError extends Error {
  constructor(label?: string) {
    const where = label ? ` ${label}` : "";
    super(`Nie udało się usunąć wydarzenia z kalendarza${where}. Wydarzenie zostało w aplikacji.`);
  }
}

interface DeleteContext {
  supabase: SupabaseClient;
  userId: string;
  withRetry: <T>(operation: () => PromiseLike<T>) => Promise<T>;
}

async function removeFiles(supabase: SupabaseClient, { bucket, paths }: StoredFiles): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) throw error;
}

async function deleteRow(job: Extract<DeleteJob, { kind: "row" }>, { supabase, withRetry }: DeleteContext) {
  const { data, error } = await withRetry<{ data: unknown; error: unknown }>(() => {
    let query = supabase.from(job.table).delete();
    for (const [column, value] of Object.entries(job.match)) query = query.eq(column, value);
    return job.mustExist ? query.select("id") : query;
  });
  if (error) throw error;
  if (job.mustExist && !(data as unknown[] | null)?.length) throw new Error("NO_ROWS_DELETED");
  if (job.files) {
    // Wiersza już nie ma; pozostawiony plik nie jest powodem, żeby przywracać wpis na ekran.
    await removeFiles(supabase, job.files).catch((err: unknown) =>
      console.warn("[deleteJobs] Nie udało się usunąć plików:", err)
    );
  }
}

async function deleteEvent(event: Extract<DeleteJob, { kind: "event" }>["event"], context: DeleteContext) {
  // Najpierw w kalendarzu zewnętrznym: gdyby tam zostało, synchronizacja przywróciłaby je w aplikacji.
  const remote = await syncLinkedEventChange(context.supabase, event, "delete", context.userId);
  if (remote.linked && !remote.ok) throw new RemoteCalendarError(remote.label);
  await deleteRow({ kind: "row", table: "events", match: { id: event.id } }, context);
}

/** Wykonuje usunięcie; wyjątek = wiersz został w bazie. */
export async function runDeleteJob(job: DeleteJob, context: DeleteContext): Promise<void> {
  switch (job.kind) {
    case "row":
      return deleteRow(job, context);
    case "files":
      return removeFiles(context.supabase, job.files);
    case "event":
      return deleteEvent(job.event, context);
    case "leaveShoppingList": {
      const { data, error } = await context.withRetry(() =>
        context.supabase.rpc("leave_shared_shopping_list", { p_list_id: job.listId })
      );
      if (error) throw error;
      if (data !== true) throw new Error("NOT_A_RECIPIENT");
      return;
    }
    case "mailMessage": {
      const { accountId, messageId, mailbox } = job;
      await createMailClient().deleteMessage({ accountId, messageId, mailbox });
      return;
    }
    case "mailInbox":
      return createMailClient().deleteInbox(job.id);
    case "pollResponse": {
      // Przez API, bo uczestnik ankiety nie musi mieć konta.
      const response = await fetch(
        `/api/meeting-polls/${encodeURIComponent(job.pollId)}/responses?responseId=${encodeURIComponent(job.responseId)}`,
        { method: "DELETE" }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    }
  }
}

/** Czy usuwany wpis nadal istnieje; dla zadań bez wiersza w bazie zawsze true. */
async function targetExists(job: DeleteJob, supabase: SupabaseClient): Promise<boolean> {
  let target: { table: string; match: Record<string, string | number> };
  if (job.kind === "row") target = job;
  else if (job.kind === "event") target = { table: "events", match: { id: job.event.id } };
  else if (job.kind === "leaveShoppingList") target = { table: "shopping_lists", match: { id: job.listId } };
  else return true;

  let query = supabase.from(target.table).select("id");
  for (const [column, value] of Object.entries(target.match)) query = query.eq(column, value);
  const { data, error } = await query.limit(1);
  if (error) throw error;
  return data.length > 0;
}

/**
 * Dokończenie usunięcia po ponownym uruchomieniu. Poprzednie żądanie mogło dojść do bazy, choć odpowiedź już
 * nie wróciła – wtedy zostają najwyżej pliki.
 */
export async function finishDeleteJob(job: DeleteJob, context: DeleteContext): Promise<void> {
  if (await targetExists(job, context.supabase)) await runDeleteJob(job, context);
  else if (job.kind === "row" && job.files) await removeFiles(context.supabase, job.files);
}
