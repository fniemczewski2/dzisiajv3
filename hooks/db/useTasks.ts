// hooks/db/useTasks.ts

import { deleteQuestion } from "@/lib/deleteQuestion";
import { format } from "date-fns";
import { TEMP_ID_PREFIX } from "@/lib/queuedTask";
import { RECURRING_TASKS_KEY } from "@/hooks/db/useRecurringTasks";
import { nextTaskOccurrence } from "@/lib/taskRecurrence";
import { useQueryClient } from "@tanstack/react-query";
import { useQueryState } from "@/hooks/useQueryState";
import { ownedOrSharedFilter } from "@/lib/postgrestFilters";
import { NotSignedInError } from "@/lib/errors";
import { OFFLINE_SYNCED_EVENT } from "@/config/storage";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Task } from "@/types/tasks";
import { useSettings } from "./useSettings";
import { useAuth } from "@/providers/AuthProvider";
import { resolveSharedEmails, getUserIdByEmail, shareErrorMessage } from "@/lib/share";
import { rejectSharedItem } from "@/lib/rejectShared";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { isAbortError } from "@/lib/abortUtils";
import { useLatestRef } from "@/hooks/useLatestRef";
import { triggerSlackSync } from "@/hooks/db/useSlackTasks";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { taskDeleteKey, withoutDeleted } from "@/lib/pendingDeletes";
import { restoreAt, undoOptions, UNDONE_EDIT } from "@/lib/undo";
import { enqueueInsert, isOffline } from "@/lib/offlineQueue";

import { omit } from "@/lib/objectUtils";
import { cols } from "@/lib/db/columns";
import { formatDatePl } from "@/lib/dateUtils";
const createSortFunction = (sortOrder: string, getPriority: (task: Task) => number) => {
  switch (sortOrder) {
    case "due_date":
      return (a: Task, b: Task) => {
        const pa = getPriority(a),
          pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        return new Date(a.due_date ?? 0).getTime() - new Date(b.due_date ?? 0).getTime();
      };
    case "due_date_alphabetical":
      return (a: Task, b: Task) => {
        const pa = getPriority(a),
          pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        const dd = new Date(a.due_date ?? 0).getTime() - new Date(b.due_date ?? 0).getTime();
        if (dd !== 0) return dd;
        return (a.title || "").localeCompare(b.title || "", "pl");
      };
    case "priority":
      return (a: Task, b: Task) => {
        const pa = getPriority(a),
          pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        return (a.priority ?? Infinity) - (b.priority ?? Infinity);
      };
    default:
      return (a: Task, b: Task) => {
        const pa = getPriority(a),
          pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        return (a.title || "").localeCompare(b.title || "", "pl");
      };
  }
};

/**
 * Termin zadania to dzień kalendarzowy. toISOString() liczy w UTC, więc data wzięta z lokalnej
 * północy (strefa Europe/Warsaw, UTC+1/+2) cofała się o jeden dzień – stąd format z lokalnych pól.
 */
const formatDate = (date: string | Date | null | undefined): string | null | undefined => {
  if (!date) return date === null ? null : undefined;
  if (typeof date === "string") return date;
  return format(date, "yyyy-MM-dd");
};

const getPriority = (task: Task): number => (task.status === "waiting_for_acceptance" ? 0 : 1);

type TaskInput = Partial<Task> & { shared_with_email?: string };

/**
 * tasks.id to w bazie integer (Supabase zwraca liczbę), a część UI – np. plan
 * dnia – przekazuje go jako tekst. Porównanie `===` liczby z tekstem zawodziło,
 * więc optymistyczne aktualizacje nie trafiały w zadanie.
 */
const sameId = (a: unknown, b: unknown): boolean => String(a) === String(b);

/** Klucz w rejestrze usunięć: id zadań są liczbami, więc bez przedrostka mieszałyby się z innymi tabelami. */

const NO_TASKS: Task[] = [];

/** Wynik usuwania: całe zadanie, tylko bieżący termin serii albo rezygnacja. */
export type DeleteTaskResult = "deleted" | "skipped" | "cancelled";

export function useTasks(dateFrom?: string, dateTo?: string) {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { settings } = useSettings();
  const sortOrder = settings.sort_order;
  const showCompleted = settings.show_completed;

  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const withRetry = useRetry();
  const queryClient = useQueryClient();

  const userEmailsRef = useRef<Record<string, string>>({});
  const rollbackRef = useRef<Task[]>([]);
  const deleteWithUndo = useUndoableDelete();

  const comparator = useMemo(() => {
    const sortFn = createSortFunction(sortOrder, getPriority);
    return (a: Task, b: Task) => {
      const doneA = a.status === "done" ? 1 : 0;
      const doneB = b.status === "done" ? 1 : 0;
      if (doneA !== doneB) return doneA - doneB;
      return sortFn(a, b);
    };
  }, [sortOrder]);

  // Pobranie przez TanStack Query (wspólna pamięć dla widoków z tym samym zakresem dat).
  // Bez sieci – ostatnia kopia z IndexedDB.
  const queryTasks = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<Task[]> => {
      if (!userId) return [];
      try {
        const { data, error: queryError } = await withRetry(() => {
          let query = supabase
            .from("tasks")
            .select(cols("tasks"))
            .or(ownedOrSharedFilter("user_id", "for_user_id", userId));
          if (dateFrom) query = query.gte("due_date", dateFrom);
          if (dateTo) query = query.lte("due_date", dateTo);
          if (!showCompleted) query = query.neq("status", "done");
          return query.abortSignal(signal);
        }, signal);

        if (queryError) throw queryError;

        const fetchedTasks = (data ?? []) as Task[];
        const adaptedTasks = fetchedTasks.map((t) => ({ ...t, shared_with_id: t.for_user_id }));
        const resolvedTasks = await resolveSharedEmails(adaptedTasks, userId, supabase, userEmailsRef);
        const tasksWithDisplayInfo = fetchedTasks.map((task, i) => ({
          ...task,
          display_share_info: resolvedTasks[i].display_share_info,
        }));
        return withoutDeleted(tasksWithDisplayInfo, (t) => taskDeleteKey(t.id));
      } catch (err) {
        // Bez sieci widok zostaje przy danych z pamięci (także odtworzonych z IndexedDB).
        if (!isAbortError(err)) toast.error("Błąd pobierania zadań.", { cause: err });
        throw err;
      }
    },
    [supabase, userId, showCompleted, dateFrom, dateTo, toast, withRetry]
  );

  const {
    data: rawTasks,
    setData: setRawTasks,
    fetching,
    refetch: fetchTasks,
  } = useQueryState<Task[]>({
    queryKey: ["tasks", userId ?? null, dateFrom ?? null, dateTo ?? null, showCompleted],
    queryFn: queryTasks,
    initial: NO_TASKS,
    enabled: Boolean(userId),
  });
  const rawTasksRef = useLatestRef(rawTasks);

  const tasks = useMemo(() => {
    return rawTasks.toSorted(comparator);
  }, [rawTasks, comparator]);

  /** Zwraca zadanie (bez sieci – tymczasowe, czekające w kolejce) albo undefined, gdy zapis się nie udał. */
  const addTask = useCallback(
    async (task: TaskInput): Promise<Task | undefined> => {
      if (!userId) {
        throw new NotSignedInError();
      }
      setLoading(true);
      const tempId = `${TEMP_ID_PREFIX}${Date.now()}`;
      const sharedWithEmail = task.shared_with_email;
      const taskData = omit(task, ["shared_with_email", "display_share_info"]);
      const optimisticTask = { ...taskData, id: tempId, user_id: userId } as Task;
      setRawTasks((prev) => [...prev, optimisticTask]);

      try {
        let finalForUserId: string = taskData.for_user_id || userId;
        if (sharedWithEmail !== undefined) {
          const fetchedId = await getUserIdByEmail(sharedWithEmail, supabase);
          if (fetchedId) finalForUserId = fetchedId;
        }

        const { data, error } = await withRetry(() =>
          supabase
            .from("tasks")
            .insert({
              ...taskData,
              user_id: userId,
              for_user_id: finalForUserId,
              due_date: formatDate(taskData.due_date),
            })
            .select(cols("tasks"))
            .single()
        );
        if (error) throw error;

        setRawTasks((prev) => prev.map((t) => (t.id === tempId ? (data as Task) : t)));
        toast.success("Dodano zadanie");
        triggerSlackSync();
        return data as Task;
      } catch (err) {
        if (isOffline()) {
          const offlinePayload = omit(task, ["shared_with_email", "display_share_info"]);
          await enqueueInsert(userId, "tasks", offlinePayload);
          toast.info("Brak sieci, zadanie zostanie zapisane po odzyskaniu połączenia.");
          return optimisticTask;
        }
        setRawTasks((prev) => prev.filter((t) => t.id !== tempId));
        toast.error(shareErrorMessage(err, "Błąd dodawania zadania."));
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, toast, withRetry, setRawTasks]
  );

  /**
   * Odwołanie jednego terminu zadania cyklicznego: dzień trafia na listę odwołanych, a zadanie
   * przechodzi na kolejny termin z siatki. Reguła i kotwica zostają, więc następne wystąpienia
   * wypadają tak jak dotąd (odpowiednik wyjątków terminów wydarzeń).
   */
  const skipTaskOccurrence = useCallback(
    (id: string): Promise<boolean> => {
      const task = rawTasksRef.current.find((t) => t.id === id);
      if (!task?.due_date || !task.is_recurring) return Promise.resolve(false);
      const next = nextTaskOccurrence(task, task.due_date);
      const skipped = Array.from(new Set([...(task.skipped_dates ?? []), task.due_date]));
      if (!next) {
        toast.info("To był ostatni termin tej serii – usuń zadanie, jeśli ma zniknąć.");
        return Promise.resolve(false);
      }
      return editTask({ ...task, due_date: next, skipped_dates: skipped }, { silent: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- editTask jest zdefiniowany niżej w tym samym module
    [rawTasksRef, toast]
  );

  const editTask = useCallback(
    async function save(
      task: Task & { shared_with_email?: string },
      options: { silent?: boolean } = {}
    ): Promise<boolean> {
      if (!userId) {
        throw new NotSignedInError();
      }
      setLoading(true);
      rollbackRef.current = rawTasksRef.current;
      const before = rawTasksRef.current.find((t) => sameId(t.id, task.id));
      setRawTasks((prev) => prev.map((t) => (sameId(t.id, task.id) ? { ...t, ...task } : t)));

      try {
        const sharedWithEmail = task.shared_with_email;
        const taskData = omit(task, [
          "shared_with_email",
          "display_share_info",
          "id",
          "user_id",
          "created_at",
          "updated_at",
          "done_at",
        ]);
        let finalForUserId = taskData.for_user_id;

        if (sharedWithEmail !== undefined) {
          const fetchedId = await getUserIdByEmail(sharedWithEmail, supabase);
          finalForUserId = fetchedId || userId;
        }

        const { error } = await withRetry(() =>
          supabase
            .from("tasks")
            .update({
              ...taskData,
              for_user_id: finalForUserId,
              due_date: formatDate(taskData.due_date),
            })
            .eq("id", task.id)
        );
        if (error) throw error;

        if (!options.silent) {
          const undo = async () => {
            if (before && (await save(before, { silent: true }))) toast.success(UNDONE_EDIT);
          };
          toast.success("Zaktualizowano zadanie", before ? undoOptions(undo) : undefined);
        }
        triggerSlackSync();
        return true;
      } catch (err) {
        setRawTasks(rollbackRef.current);
        toast.error(shareErrorMessage(err, "Błąd aktualizacji zadania."));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, toast, withRetry, rawTasksRef, setRawTasks]
  );

  /**
   * Usuwa zadanie z oknem na cofnięcie. Przy zadaniu cyklicznym z kolejnym terminem pyta, czy usunąć
   * tylko bieżący termin, czy całą serię. `fallback` – zadanie spoza pobranej listy (np. wykonane,
   * ukryte filtrem, a widoczne w widoku zadań cyklicznych).
   */
  const deleteTask = useCallback(
    async (id: string, fallback?: Task, onUndo?: () => void): Promise<DeleteTaskResult> => {
      if (!userId) {
        throw new NotSignedInError();
      }
      const index = rawTasksRef.current.findIndex((t) => sameId(t.id, id));
      const removed = rawTasksRef.current[index] ?? fallback;
      if (!removed) return "cancelled";
      // Cudze zadanie: odbiorca może je tylko odrzucić u siebie; usuwa właściciel.
      if (removed.user_id && removed.user_id !== userId) {
        const rejected = await rejectSharedItem({ supabase, toast, kind: "task", id: String(id) });
        if (rejected) setRawTasks((prev) => prev.filter((t) => !sameId(t.id, id)));
        return rejected ? "deleted" : "cancelled";
      }
      const next = removed.due_date ? nextTaskOccurrence(removed, removed.due_date) : null;

      /** Zadanie cykliczne: pytanie o zakres i – przy wyborze jednego terminu – przeniesienie na następny. */
      const resolveRecurring = async (occurrence: string): Promise<DeleteTaskResult | null> => {
        const choice = await toast.choose(`Zadanie „${removed.title}” jest cykliczne. Co usunąć?`, {
          confirmLabel: "Całą serię",
          altLabel: "Tylko ten termin",
        });
        if (!choice) return "cancelled";
        if (choice !== "alt") return null;
        const skipped = Array.from(new Set([...(removed.skipped_dates ?? []), removed.due_date]));
        // Wykonane zadanie po przejściu na nowy termin musi znów być do zrobienia.
        const status = removed.status === "done" ? "pending" : removed.status;
        const saved = await editTask(
          { ...removed, status, due_date: occurrence, skipped_dates: skipped },
          { silent: true }
        );
        if (!saved) return "cancelled";
        toast.success(
          `Usunięto termin. Następny: ${formatDatePl(occurrence)}`,
          undoOptions(async () => {
            if (await editTask(removed, { silent: true })) onUndo?.();
          })
        );
        return "skipped";
      };

      if (next) {
        const resolved = await resolveRecurring(next);
        if (resolved) return resolved;
      }

      const confirmed = await deleteWithUndo({
        key: taskDeleteKey(id),
        question: next ? null : deleteQuestion(removed.title),
        done: "Usunięto zadanie",
        failed: "Błąd usuwania zadania.",
        hide: () => setRawTasks((prev) => prev.filter((t) => !sameId(t.id, id))),
        restore: () => {
          setRawTasks((prev) => restoreAt(prev, index, removed, (t) => sameId(t.id, id)));
          onUndo?.();
        },
        job: { kind: "row", table: "tasks", match: { id: id } },
        onCommitted: triggerSlackSync,
      });
      return confirmed ? "deleted" : "cancelled";
    },
    [supabase, userId, toast, editTask, deleteWithUndo, rawTasksRef, setRawTasks]
  );

  const acceptTask = useCallback(
    async (id: string | number) => {
      if (!userId) {
        throw new NotSignedInError();
      }
      const cleanId = String(id).replace(/^task-/, "");
      setLoading(true);
      rollbackRef.current = rawTasksRef.current;
      setRawTasks((prev) => prev.map((t) => (String(t.id) === cleanId ? { ...t, status: "pending" } : t)));

      try {
        const { data, error } = await withRetry(() =>
          supabase
            .from("tasks")
            .update({ status: "pending" })
            .eq("id", cleanId)
            .eq("for_user_id", userId)
            .eq("status", "waiting_for_acceptance")
            .select("id")
        );
        if (error) throw error;
        if (!data || data.length === 0) throw new Error("NO_ROWS_UPDATED");
        toast.success("Zaakceptowano zadanie");
      } catch {
        setRawTasks(rollbackRef.current);
        toast.error("Nie udało się zaakceptować zadania. Odśwież listę i spróbuj ponownie.");
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, toast, withRetry, rawTasksRef, setRawTasks]
  );

  /**
   * Oznacza zadanie jako wykonane (`done = true`) albo cofa to oznaczenie.
   * Datę wykonania (done_at) ustawia i czyści trigger w bazie.
   */
  const setDoneTask = useCallback(
    async function save(id: string, done = true, undoing = false): Promise<boolean> {
      if (!userId) {
        throw new NotSignedInError();
      }
      const status = done ? "done" : "pending";
      setLoading(true);
      rollbackRef.current = rawTasksRef.current;
      setRawTasks((prev) => prev.map((t) => (sameId(t.id, id) ? { ...t, status } : t)));

      try {
        const { error } = await withRetry(() => supabase.from("tasks").update({ status }).eq("id", id));
        if (error) throw error;
        const undo = async () => {
          if (!(await save(id, false, true))) return;
          // Lista bez wykonanych zadań nie ma już tego wiersza w pamięci.
          void queryClient.invalidateQueries({ queryKey: ["tasks"] });
          void queryClient.invalidateQueries({ queryKey: [RECURRING_TASKS_KEY] });
        };
        if (done) toast.success("Wykonano zadanie", undoOptions(undo));
        else toast.success(undoing ? "Cofnięto wykonanie zadania" : "Przywrócono zadanie do wykonania");

        // Sync sam sprawdza, czy zadanie jest powiązane z listą Slack.
        triggerSlackSync();
        return true;
      } catch {
        setRawTasks(rollbackRef.current);
        toast.error(done ? "Błąd wykonania zadania." : "Nie udało się przywrócić zadania.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, toast, withRetry, rawTasksRef, setRawTasks, queryClient]
  );

  const rescheduleTask = useCallback(
    async function move(taskId: string, newDate: string, isUndo = false): Promise<unknown> {
      if (!userId) {
        throw new NotSignedInError();
      }
      setLoading(true);
      rollbackRef.current = rawTasksRef.current;
      const previousDate = rawTasksRef.current.find((t) => sameId(t.id, taskId))?.due_date;
      setRawTasks((prev) => prev.map((t) => (sameId(t.id, taskId) ? { ...t, due_date: newDate } : t)));

      try {
        const { data, error } = await withRetry(() =>
          supabase.from("tasks").update({ due_date: newDate }).eq("id", taskId).select(cols("tasks")).single()
        );
        if (error) throw error;
        if (isUndo) toast.success(UNDONE_EDIT);
        else
          toast.success(
            "Zmieniono termin zadania",
            previousDate ? undoOptions(() => move(taskId, previousDate, true)) : undefined
          );
        return data;
      } catch {
        setRawTasks(rollbackRef.current);
        toast.error("Błąd zmiany terminu zadania.");
      } finally {
        setLoading(false);
      }
    },
    [supabase, userId, toast, withRetry, rawTasksRef, setRawTasks]
  );

  // Zapisy wykonane bez sieci zostały wysłane – pobieramy listę z bazy.
  useEffect(() => {
    const onSynced = () => void fetchTasks();
    globalThis.addEventListener(OFFLINE_SYNCED_EVENT, onSynced);
    return () => globalThis.removeEventListener(OFFLINE_SYNCED_EVENT, onSynced);
  }, [fetchTasks]);

  return {
    tasks,
    loading,
    fetching,
    fetchTasks,
    addTask,
    editTask,
    deleteTask,
    acceptTask,
    setDoneTask,
    rescheduleTask,
    skipTaskOccurrence,
  };
}
