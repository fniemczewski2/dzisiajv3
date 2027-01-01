// hooks/db/useShoppingLists.ts

import { deleteQuestion } from "@/lib/deleteQuestion";
import { flushPendingDeletes } from "@/lib/pendingDeletes";
import { useQueryState } from "@/hooks/useQueryState";
import { ownedOrSharedFilter, assertUuid } from "@/lib/postgrestFilters";
import { NotSignedInError } from "@/lib/errors";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useState, useCallback, useRef, useEffect } from "react";
import { ShoppingElement, ShoppingList } from "@/types/shopping";
import { useAuth } from "@/providers/AuthProvider";
import { resolveSharedEmails, getUserIdByEmail, shareErrorMessage } from "@/lib/share";
import { MAX_SHOPPING_LISTS } from "@/config/limits";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { isAbortError } from "@/lib/abortUtils";
import { useSharedListNotifier } from "@/hooks/useSharedListNotifier";

import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { previousValues, restoreAt, undoOptions, UNDONE_EDIT } from "@/lib/undo";
import { omit } from "@/lib/objectUtils";
import { cols } from "@/lib/db/columns";
function listQuestion(name: string, isOwner: boolean, isShared: boolean): string {
  if (!isOwner) {
    return `Wypisać się z listy „${name}”? Zniknie z Twoich list, a właściciel zachowa ją u siebie.`;
  }
  return deleteQuestion(name, isShared ? "Lista jest udostępniona, zniknie także u drugiej osoby." : undefined);
}

const NO_LISTS: ShoppingList[] = [];

export function useShoppingLists() {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const [loading, setLoading] = useState(false);

  const userEmailsRef = useRef<Record<string, string>>({});
  /** Ostatni stan pozycji potwierdzony przez bazę – do cofnięcia po błędzie. */
  const confirmedElementsRef = useRef<Record<string, ShoppingElement[]>>({});
  /** Kolejka zapisów pozycji per lista – szybkie kliknięcia zapisują się po kolei. */
  const writeQueueRef = useRef<Record<string, Promise<void>>>({});
  const { toast } = useToast();
  const withRetry = useRetry();
  const deleteWithUndo = useUndoableDelete();
  const { track: trackSharedChange } = useSharedListNotifier(supabase, (listId) =>
    Promise.allSettled([writeQueueRef.current[listId]])
  );

  const queryLists = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<ShoppingList[]> => {
      if (!userId) throw new NotSignedInError();
      try {
        const { data, error } = await withRetry(
          () =>
            supabase
              .from("shopping_lists")
              .select(cols("shopping_lists"))
              .or(ownedOrSharedFilter("user_id", "shared_with_id", userId))
              .limit(MAX_SHOPPING_LISTS)
              .abortSignal(signal),
          signal
        );
        if (error) throw error;
        const fetchedLists = (data || []) as ShoppingList[];
        const listsWithDisplayInfo = await resolveSharedEmails(fetchedLists, userId, supabase, userEmailsRef);
        confirmedElementsRef.current = Object.fromEntries(listsWithDisplayInfo.map((l) => [l.id ?? "", l.elements]));
        return listsWithDisplayInfo;
      } catch (err) {
        if (!isAbortError(err)) toast.error("Błąd pobierania list zakupów.", { cause: err });
        throw err;
      }
    },
    [supabase, userId, toast, withRetry]
  );
  const {
    data: lists,
    setData: setLists,
    fetching,
    refetch,
  } = useQueryState<ShoppingList[]>({
    queryKey: ["shopping-lists", userId ?? null],
    queryFn: queryLists,
    initial: NO_LISTS,
    enabled: Boolean(userId),
  });
  const listsRef = useLatestRef(lists);

  // Wspólne listy na żywo (Supabase Realtime): zmiana u drugiej osoby – własnej albo
  // udostępnionej listy – odświeża dane. Najpierw czekamy na własne zapisy w toku,
  // żeby odświeżenie nie cofnęło ich na ekranie. RLS obowiązuje także w Realtime.
  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      void Promise.allSettled(Object.values(writeQueueRef.current)).then(() => refetch());
    };
    const channel = supabase
      .channel(`shopping_lists_${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shopping_lists", filter: `user_id=eq.${assertUuid(userId)}` },
        refresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shopping_lists", filter: `shared_with_id=eq.${assertUuid(userId)}` },
        refresh
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, refetch]);

  /**
   * Odświeżenie list. Szkielet wczytywania pokazujemy tylko przy pierwszym
   * wczytaniu, więc opcja `background` zostaje dla zgodności wywołań.
   */
  const fetchShoppingLists = useCallback(
    async (_options: { background?: boolean } = {}) => {
      await refetch();
    },
    [refetch]
  );

  const addShoppingList = useCallback(
    async (name: string, sharedWithEmail: string | null): Promise<boolean> => {
      if (!userId) {
        throw new NotSignedInError();
      }
      if (lists.length >= MAX_SHOPPING_LISTS) {
        toast.error(`Osiągnięto limit ${MAX_SHOPPING_LISTS} list zakupów.`);
        return false;
      }
      setLoading(true);
      // Usunięta przed chwilą pozycja (okno „Cofnij”) nadal zajmuje nazwę albo limit w bazie.
      await flushPendingDeletes();

      try {
        let sharedWithUuid: string | null = null;
        if (sharedWithEmail) {
          sharedWithUuid = await getUserIdByEmail(sharedWithEmail, supabase);
        }

        const { error } = await withRetry(() =>
          supabase
            .from("shopping_lists")
            .insert([{ name, shared_with_id: sharedWithUuid, elements: [], user_id: userId }])
        );
        if (error) throw error;

        await fetchShoppingLists({ background: true });
        toast.success("Dodano listę zakupów");
        return true;
      } catch (err) {
        toast.error(shareErrorMessage(err, "Błąd dodawania listy zakupów."));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [lists.length, supabase, userId, fetchShoppingLists, toast, withRetry]
  );

  const editShoppingList = useCallback(
    async function save(
      id: string,
      updates: Partial<ShoppingList> & { shared_with_email?: string },
      isUndo = false
    ): Promise<boolean> {
      if (!userId) {
        throw new NotSignedInError();
      }
      setLoading(true);
      const previous = listsRef.current;
      const before = previous.find((l) => l.id === id);
      const sharedWithEmail = updates.shared_with_email;
      const finalUpdates = omit(updates, ["shared_with_email", "display_share_info"]);
      setLists((prev) => prev.map((l) => (l.id === id ? { ...l, ...finalUpdates } : l)));

      try {
        if (sharedWithEmail !== undefined) {
          finalUpdates.shared_with_id = await getUserIdByEmail(sharedWithEmail, supabase);
        }

        const { error } = await withRetry(() => supabase.from("shopping_lists").update(finalUpdates).eq("id", id));
        if (error) throw error;

        // Nowa nazwa jest już na ekranie; odświeżamy w tle tylko przy zmianie
        // udostępnienia (opis „udostępnione dla…” liczy się po stronie bazy).
        if ("shared_with_id" in finalUpdates) void fetchShoppingLists({ background: true });
        if (isUndo) toast.success(UNDONE_EDIT);
        else
          toast.success(
            "Zaktualizowano listę zakupów",
            before ? undoOptions(() => save(id, previousValues(before, finalUpdates), true)) : undefined
          );
        return true;
      } catch (err) {
        setLists(previous);
        toast.error(shareErrorMessage(err, "Błąd aktualizacji listy zakupów."));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [userId, supabase, listsRef, fetchShoppingLists, toast, withRetry, setLists]
  );

  /**
   * Zmiana pozycji listy (odhaczenie, dodanie, usunięcie). Ekran zmienia się
   * od razu, zapis idzie w tle – bez przeładowania list, szkieletu,
   * blokowania przycisków i komunikatu przy każdym kliknięciu. Zmiany liczymy
   * od najnowszego stanu, a zapisy jednej listy idą po kolei, więc szybkie
   * klikanie nie gubi zmian. Przy błędzie wracamy do stanu z bazy.
   */
  const updateElements = useCallback(
    (id: string, change: (elements: ShoppingElement[]) => ShoppingElement[]) => {
      const current = listsRef.current.find((l) => l.id === id);
      if (!current) return;
      const next = change(current.elements);
      // Wspólna lista: zmiana trafia do zbiorczego powiadomienia dla drugiej osoby.
      if (current.shared_with_id) trackSharedChange(id, current.elements, next);
      listsRef.current = listsRef.current.map((l) => (l.id === id ? { ...l, elements: next } : l));
      setLists(listsRef.current);

      const write = async () => {
        const { error } = await supabase.from("shopping_lists").update({ elements: next }).eq("id", id);
        if (error) throw error;
        confirmedElementsRef.current[id] = next;
      };
      const queued = (writeQueueRef.current[id] ?? Promise.resolve()).then(write).catch(() => {
        const confirmed = confirmedElementsRef.current[id];
        if (confirmed) {
          listsRef.current = listsRef.current.map((l) => (l.id === id ? { ...l, elements: confirmed } : l));
          setLists(listsRef.current);
        }
        toast.error("Nie udało się zapisać zmiany na liście.");
      });
      writeQueueRef.current[id] = queued;
    },
    [supabase, toast, listsRef, setLists, trackSharedChange]
  );

  const deleteShoppingList = useCallback(
    async (id: string) => {
      if (!userId) {
        throw new NotSignedInError();
      }
      const list = lists.find((l) => l.id === id);
      const isOwner = !list || list.user_id === userId;

      const index = lists.findIndex((l) => l.id === id);
      await deleteWithUndo({
        key: id,
        question: listQuestion(list?.name ?? "", isOwner, Boolean(list?.shared_with_id)),
        confirmOptions: isOwner ? undefined : { confirmLabel: "Wypisz się" },
        done: isOwner ? "Usunięto listę zakupów" : "Wypisano Cię z listy zakupów",
        failed: isOwner
          ? "Błąd usuwania listy zakupów."
          : "Nie udało się wypisać z listy. Odśwież listy i spróbuj ponownie.",
        hide: () => setLists((prev) => prev.filter((l) => l.id !== id)),
        restore: () => {
          if (list) setLists((prev) => restoreAt(prev, index, list, (l) => l.id === id));
        },
        job: isOwner
          ? { kind: "row", table: "shopping_lists", match: { id, user_id: userId }, mustExist: true }
          : { kind: "leaveShoppingList", listId: id },
      });
    },
    [userId, lists, deleteWithUndo, setLists]
  );

  /** Usunięcie pozycji listy: pytanie, a potem „Cofnij” przywracające ją na to samo miejsce. */
  const removeElement = useCallback(
    async (listId: string, elementId: string) => {
      const elements = listsRef.current.find((l) => l.id === listId)?.elements ?? [];
      const index = elements.findIndex((el) => el.id === elementId);
      const removed = elements[index];
      if (!removed || !(await toast.confirm(`Usunąć „${removed.text}” z listy?`))) return;
      updateElements(listId, (els) => els.filter((el) => el.id !== elementId));
      toast.success(
        "Usunięto pozycję",
        undoOptions(() => updateElements(listId, (els) => restoreAt(els, index, removed, (el) => el.id === elementId)))
      );
    },
    [listsRef, toast, updateElements]
  );

  return {
    lists,
    loading,
    fetching,
    maxLists: MAX_SHOPPING_LISTS,
    fetchShoppingLists,
    addShoppingList,
    editShoppingList,
    updateElements,
    removeElement,
    deleteShoppingList,
  };
}
