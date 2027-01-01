// hooks/db/useSharing.ts
//
// Udostępnianie filmów, przepisów i notatek tylko do odczytu (tabela content_shares): komu udostępniam, kto
// udostępnia mnie, wybór oglądanej listy oraz jej treść z funkcji get_shared_* (odbiorca nie czyta tabel właściciela).

import { useCallback, useMemo, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { cols } from "@/lib/db/columns";
import { flushPendingDeletes, withoutDeleted } from "@/lib/pendingDeletes";
import { fetchEmails, getUserIdByEmail, shareErrorMessage } from "@/lib/share";
import { sharingPeople } from "@/lib/shares";
import { restoreAt } from "@/lib/undo";
import type { ContentShare, SharedPerson, ShareKind, ShareScope, ShareSubject } from "@/types/shares";

const NO_SHARES: ContentShare[] = [];
/** Zapis udostępnienia, które już istnieje (unikalny klucz). */
const UNIQUE_VIOLATION = "23505";

const SHARED_RPC: Record<ShareKind, string> = {
  movies: "get_shared_movies",
  recipes: "get_shared_recipes",
  notes: "get_shared_notes",
};

const SCOPE_LABEL: Record<ShareScope, string> = { all: "cała lista", folder: "folder", item: "jeden wpis" };

/** Rezygnacja usuwa wszystkie udostępnienia od tej osoby naraz, stąd wspólny klucz. */
const leaveKey = (ownerId: string, kind: ShareKind) => `leave:${ownerId}:${kind}`;

export function useSharing(kind: ShareKind) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const deleteWithUndo = useUndoableDelete();
  const [ownerId, setOwnerId] = useState("");

  const {
    data: shares,
    setData,
    refetch,
  } = useQueryState<ContentShare[]>({
    queryKey: ["content-shares", userId ?? null, kind],
    enabled: Boolean(userId),
    initial: NO_SHARES,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("content_shares")
        .select(cols("content_shares"))
        .eq("kind", kind)
        .abortSignal(signal);
      if (error) throw error;
      const rows = (data ?? []) as unknown as Omit<ContentShare, "email">[];
      const other = (row: (typeof rows)[number]) => (row.user_id === userId ? row.shared_with_id : row.user_id);
      const emails = rows.length > 0 ? await fetchEmails([...new Set(rows.map(other))], supabase) : {};
      const named = rows.map((row) => ({ ...row, email: emails[other(row)] ?? "Nieznana osoba" }));
      return withoutDeleted(withoutDeleted(named), (row) =>
        row.user_id === userId ? null : leaveKey(row.user_id, kind)
      );
    },
  });

  const outgoing = useMemo(() => shares.filter((s) => s.user_id === userId), [shares, userId]);
  const people = useMemo(() => sharingPeople(shares.filter((s) => s.user_id !== userId)), [shares, userId]);
  // Odebrany dostęp albo rezygnacja: wracamy do własnej listy.
  const viewed = people.find((person) => person.id === ownerId) ?? null;

  const shareWith = useCallback(
    async (email: string, subject: ShareSubject): Promise<boolean> => {
      if (!userId) return false;
      try {
        // Oczekujące odebranie dostępu tej samej osobie usunęłoby nowe udostępnienie.
        await flushPendingDeletes();
        const personId = await getUserIdByEmail(email, supabase);
        const { error } = await supabase.from("content_shares").insert({
          user_id: userId,
          shared_with_id: personId,
          kind,
          scope: subject.scope,
          target: subject.target,
        });
        if (error && error.code !== UNIQUE_VIOLATION) throw error;
        await refetch();
        toast.success(`Udostępniono: ${email}`);
        return true;
      } catch (err) {
        toast.error(shareErrorMessage(err, "Nie udało się udostępnić."), { cause: err });
        return false;
      }
    },
    [supabase, userId, kind, refetch, toast]
  );

  const removeShare = useCallback(
    async (share: ContentShare): Promise<void> => {
      const index = shares.findIndex((s) => s.id === share.id);
      await deleteWithUndo({
        key: share.id,
        question: `Odebrać dostęp (${SCOPE_LABEL[share.scope]})? ${share.email} przestanie widzieć te treści.`,
        confirmOptions: { confirmLabel: "Odbierz dostęp" },
        done: "Odebrano dostęp",
        failed: "Nie udało się odebrać dostępu.",
        hide: () => setData((list) => list.filter((s) => s.id !== share.id)),
        restore: () => setData((list) => restoreAt(list, index, share, (s) => s.id === share.id)),
        job: { kind: "row", table: "content_shares", match: { id: share.id } },
      });
    },
    [shares, setData, deleteWithUndo]
  );

  /** Odbiorca rezygnuje ze wszystkiego, co ta osoba udostępniła w tym module. */
  const leave = useCallback(
    async (person: SharedPerson): Promise<void> => {
      if (!userId) return;
      const removed = shares.filter((s) => s.user_id === person.id);
      await deleteWithUndo({
        key: leaveKey(person.id, kind),
        question: `Zrezygnować z listy? Treści od ${person.email} znikną z Twojego widoku.`,
        confirmOptions: { confirmLabel: "Zrezygnuj" },
        done: "Zrezygnowano z listy",
        failed: "Nie udało się zrezygnować z listy.",
        hide: () => setData((list) => list.filter((s) => s.user_id !== person.id)),
        restore: () => setData((list) => [...list.filter((s) => s.user_id !== person.id), ...removed]),
        job: {
          kind: "row",
          table: "content_shares",
          match: { user_id: person.id, shared_with_id: userId, kind },
        },
      });
    },
    [shares, userId, kind, setData, deleteWithUndo]
  );

  return { outgoing, people, viewed, view: setOwnerId, shareWith, removeShare, leave };
}

/** Treść udostępniona przez `ownerId`; null – nic nie pobieramy. */
export function useSharedContent<T>(kind: ShareKind, ownerId: string | null) {
  const { supabase, user } = useAuth();
  const { toast } = useToast();
  const { data, fetching } = useQueryState<T[] | null>({
    queryKey: ["shared-content", user?.id ?? null, kind, ownerId],
    enabled: Boolean(user?.id && ownerId),
    initial: null,
    queryFn: async ({ signal }) => {
      const { data: rows, error } = await supabase.rpc(SHARED_RPC[kind], { p_owner: ownerId }).abortSignal(signal);
      if (error) {
        if (!signal.aborted) toast.error("Nie udało się pobrać udostępnionej listy.", { cause: error });
        throw error;
      }
      return (rows ?? []) as T[];
    },
  });
  return { rows: data, loading: fetching && data === null };
}
