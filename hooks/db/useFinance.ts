// hooks/db/useFinance.ts
//
// Dane Finansów: profile, rachunki stałe i transakcje. Zmiany zapisują się
// od razu (optymistycznie), a błędy cofają stan i pokazują komunikat.

import { deleteQuestion } from "@/lib/deleteQuestion";
import { flushPendingDeletes } from "@/lib/pendingDeletes";
import { formatAmount } from "@/lib/amountUtils";
import { useQueryState } from "@/hooks/useQueryState";
import { FINANCE_HISTORY_MONTHS, MAX_FINANCE_PROFILES } from "@/config/limits";
import { useCallback, useMemo } from "react";
import { addMonths, format, parseISO } from "date-fns";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { useLatestRef } from "@/hooks/useLatestRef";
import { previousValues, restoreAt, undoOptions, UNDONE_EDIT } from "@/lib/undo";
import { createAbortError, isAbortError } from "@/lib/abortUtils";
import { getAppDate } from "@/lib/dateUtils";
import { billOccurrences, importKey, suggestBillLink, suggestCategoryName } from "@/lib/finance";
import type { BudgetCategory } from "@/types/bills";
import { type FinanceProfile, type NewTransaction, type RecurringBill, type Transaction } from "@/types/finance";

import { BILL_TASK_CATEGORY, billTaskTitle } from "@/shared/bills";
import { cols, pickColumns } from "@/lib/db/columns";

// --- Profile ----------------------------------------------------------------------

const NO_PROFILES: FinanceProfile[] = [];
const NO_BILLS: RecurringBill[] = [];
const NO_TRANSACTIONS: Transaction[] = [];

export function useFinanceProfiles() {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const queryProfiles = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<FinanceProfile[]> => {
      const { data, error } = await supabase
        .from("finance_profiles")
        .select(cols("finance_profiles"))
        .eq("user_id", userId as string)
        .order("sort_order", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as FinanceProfile[];
    },
    [supabase, userId]
  );
  const {
    data: profiles,
    setData: setProfiles,
    refetch: fetchProfiles,
  } = useQueryState<FinanceProfile[]>({
    queryKey: ["finance-profiles", userId ?? null],
    queryFn: queryProfiles,
    initial: NO_PROFILES,
    enabled: Boolean(userId),
  });

  const profilesRef = useLatestRef(profiles);
  const deleteWithUndo = useUndoableDelete();

  const addProfile = useCallback(
    async (name: string, color: string | null = null) => {
      if (!userId || profiles.length >= MAX_FINANCE_PROFILES) return;
      // Usunięta przed chwilą pozycja (okno „Cofnij”) nadal zajmuje nazwę albo limit w bazie.
      await flushPendingDeletes();
      const { data, error } = await supabase
        .from("finance_profiles")
        .insert({ user_id: userId, name: name.trim().slice(0, 40), color, sort_order: profiles.length })
        .select(cols("finance_profiles"))
        .single();
      if (error) {
        toast.error(error.code === "23514" ? error.message : "Nie udało się dodać profilu.");
        return;
      }
      setProfiles((p) => [...p, data as FinanceProfile]);
    },
    [supabase, userId, profiles.length, toast, setProfiles]
  );

  const updateProfile = useCallback(
    async function save(
      id: string,
      patch: Partial<Pick<FinanceProfile, "name" | "color">>,
      isUndo = false
    ): Promise<void> {
      const previous = profilesRef.current;
      const before = previous.find((x) => x.id === id);
      setProfiles((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      const { error } = await supabase.from("finance_profiles").update(patch).eq("id", id);
      if (error) {
        setProfiles(previous);
        toast.error("Nie udało się zapisać profilu.", { cause: error });
        return;
      }
      if (isUndo) toast.success(UNDONE_EDIT);
      else
        toast.success(
          "Zapisano profil",
          before ? undoOptions(() => save(id, previousValues(before, patch), true)) : undefined
        );
    },
    [supabase, profilesRef, toast, setProfiles]
  );

  const removeProfile = useCallback(
    async (id: string) => {
      const index = profilesRef.current.findIndex((x) => x.id === id);
      const removed = profilesRef.current[index];
      await deleteWithUndo({
        key: id,
        question: deleteQuestion(removed?.name, "Rachunki i transakcje zostaną, ale bez przypisanego profilu."),
        done: "Usunięto profil",
        failed: "Nie udało się usunąć profilu.",
        hide: () => setProfiles((list) => list.filter((x) => x.id !== id)),
        restore: () => {
          if (removed) setProfiles((list) => restoreAt(list, index, removed, (x) => x.id === id));
        },
        job: { kind: "row", table: "finance_profiles", match: { id: id } },
      });
    },
    [profilesRef, setProfiles, deleteWithUndo]
  );

  return {
    profiles,
    addProfile,
    updateProfile,
    removeProfile,
    fetchProfiles,
    maxReached: profiles.length >= MAX_FINANCE_PROFILES,
  };
}

// --- Rachunki stałe -----------------------------------------------------------------

export function useRecurringBills() {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const queryBills = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<RecurringBill[]> => {
      const { data, error } = await supabase
        .from("recurring_bills")
        .select(cols("recurring_bills"))
        .eq("user_id", userId as string)
        .order("name", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;
      return ((data ?? []) as RecurringBill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
    },
    [supabase, userId]
  );
  const {
    data: bills,
    setData: setBills,
    fetching: loading,
    updatedAt,
    refetch: fetchBills,
  } = useQueryState<RecurringBill[]>({
    queryKey: ["recurring-bills", userId ?? null],
    queryFn: queryBills,
    initial: NO_BILLS,
    enabled: Boolean(userId),
  });

  const billsRef = useLatestRef(bills);
  const deleteWithUndo = useUndoableDelete();

  /**
   * Zadanie „Zapłać: …” na dziś, jeśli termin wypada dziś. Zwykle tworzy je
   * nocny process-reminders; tu domykamy przypadek rachunku dodanego w ciągu dnia.
   * Unikalny indeks (rachunek, termin) chroni przed duplikatem.
   */
  const ensureTodayTask = useCallback(
    async (bill: RecurringBill) => {
      if (!userId) return;
      const today = getAppDate();
      if (!billOccurrences(bill, today, today).length) return;
      await supabase.from("tasks").upsert(
        {
          title: billTaskTitle(bill.name),
          description: `${formatAmount(Number(bill.amount))} zł`,
          category: BILL_TASK_CATEGORY,
          priority: 2,
          due_date: today,
          status: "pending",
          user_id: userId,
          for_user_id: userId,
          recurring_bill_id: bill.id,
          bill_due_date: today,
        },
        { onConflict: "recurring_bill_id,bill_due_date", ignoreDuplicates: true }
      );
    },
    [supabase, userId]
  );

  const saveBill = useCallback(
    async function save(
      bill: Omit<RecurringBill, "id" | "user_id"> & { id?: string },
      isUndo = false
    ): Promise<RecurringBill | null> {
      if (!userId) return null;
      const before = bill.id ? billsRef.current.find((b) => b.id === bill.id) : undefined;
      const row = {
        name: bill.name.trim().slice(0, 120),
        amount: Math.max(0, Number(bill.amount) || 0),
        currency: bill.currency,
        amount_pln: bill.amount_pln,
        category_id: bill.category_id,
        profile_id: bill.profile_id,
        start_date: bill.start_date,
        recurrence: bill.recurrence,
        active: bill.active,
        updated_at: new Date().toISOString(),
      };
      const query = bill.id
        ? supabase.from("recurring_bills").update(row).eq("id", bill.id).select(cols("recurring_bills")).single()
        : supabase
            .from("recurring_bills")
            .insert({ ...row, user_id: userId })
            .select(cols("recurring_bills"))
            .single();
      const { data, error } = await query;
      if (error || !data) {
        toast.error("Nie udało się zapisać rachunku.", { cause: error });
        return null;
      }
      const saved = { ...(data as RecurringBill), amount: Number((data as RecurringBill).amount) };
      setBills((list) => (bill.id ? list.map((b) => (b.id === saved.id ? saved : b)) : [...list, saved]));
      await ensureTodayTask(saved);
      if (isUndo) toast.success(UNDONE_EDIT);
      else
        toast.success(
          bill.id ? "Zapisano rachunek" : "Dodano rachunek",
          before ? undoOptions(() => save(before, true)) : undefined
        );
      return saved;
    },
    [supabase, userId, toast, ensureTodayTask, billsRef, setBills]
  );

  /** Oznacza miesiąc (yyyy-MM) jako opłacony bez transakcji albo zdejmuje oznaczenie. */
  const markBillPaid = useCallback(
    async function mark(id: string, monthKey: string, paid: boolean, isUndo = false): Promise<void> {
      const before = billsRef.current.find((b) => b.id === id)?.paid_months ?? [];
      const others = before.filter((m) => m !== monthKey);
      const paidMonths = paid ? [...others, monthKey].sort((a, b) => a.localeCompare(b)) : others;
      const show = (months: string[]) =>
        setBills((list) => list.map((b) => (b.id === id ? { ...b, paid_months: months } : b)));
      show(paidMonths);
      const { data, error } = await supabase
        .from("recurring_bills")
        .update({ paid_months: paidMonths, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id");
      if (error || !data?.length) {
        show(before);
        toast.error("Nie udało się zapisać oznaczenia płatności.", { cause: error });
        return;
      }
      if (isUndo) toast.success(UNDONE_EDIT);
      else
        toast.success(
          paid ? "Oznaczono jako opłacony" : "Zdjęto oznaczenie „opłacony”",
          undoOptions(() => mark(id, monthKey, !paid, true))
        );
    },
    [supabase, toast, billsRef, setBills]
  );

  const removeBill = useCallback(
    async (id: string) => {
      const index = billsRef.current.findIndex((x) => x.id === id);
      const removed = billsRef.current[index];
      await deleteWithUndo({
        key: id,
        question: deleteQuestion(removed?.name, "Powiązane transakcje zostaną, bez powiązania."),
        done: "Usunięto rachunek",
        failed: "Nie udało się usunąć rachunku.",
        hide: () => setBills((list) => list.filter((x) => x.id !== id)),
        restore: () => {
          if (removed) setBills((list) => restoreAt(list, index, removed, (x) => x.id === id));
        },
        job: { kind: "row", table: "recurring_bills", match: { id: id } },
      });
    },
    [billsRef, setBills, deleteWithUndo]
  );

  return { bills, loading, updatedAt, fetchBills, saveBill, markBillPaid, removeBill };
}

// --- Transakcje ------------------------------------------------------------------------

interface TransactionsOptions {
  from: string;
  to: string;
}

function normalizeTx(t: Transaction): Transaction {
  return { ...t, amount: Number(t.amount) };
}

export function useTransactions({ from, to }: TransactionsOptions) {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const withRetry = useRetry();

  const queryTransactions = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<Transaction[]> => {
      try {
        const { data, error } = await withRetry(
          () =>
            supabase
              .from("transactions")
              .select(cols("transactions"))
              .eq("user_id", userId as string)
              .gte("date", from)
              .lte("date", to)
              .order("date", { ascending: false })
              .order("created_at", { ascending: false })
              .abortSignal(signal),
          signal
        );
        if (error) {
          // Przerwane żądanie (zmiana dnia, odmontowanie widżetu) PostgREST zgłasza jako błąd w wyniku,
          // a nie wyjątek – to nie awaria, więc bez komunikatu.
          if (signal.aborted) throw createAbortError();
          throw error;
        }
        // Dzień bez transakcji to pusta lista, nie błąd.
        return ((data ?? []) as Transaction[]).map(normalizeTx);
      } catch (err) {
        if (!isAbortError(err)) toast.error("Nie udało się pobrać transakcji.", { cause: err });
        throw err;
      }
    },
    [supabase, userId, from, to, toast, withRetry]
  );
  const {
    data: transactions,
    setData: setTransactions,
    fetching: loading,
    updatedAt,
    refetch: fetchTransactions,
  } = useQueryState<Transaction[]>({
    queryKey: ["transactions", userId ?? null, from, to],
    queryFn: queryTransactions,
    initial: NO_TRANSACTIONS,
    enabled: Boolean(userId),
  });

  const transactionsRef = useLatestRef(transactions);
  const deleteWithUndo = useUndoableDelete();

  /** Historia do sugestii (D1/D2): transakcje z kategorią lub powiązaniem z 12 miesięcy. */
  const loadHistory = useCallback(async (): Promise<Transaction[]> => {
    if (!userId) return [];
    const since = format(addMonths(parseISO(getAppDate()), -FINANCE_HISTORY_MONTHS), "yyyy-MM-dd");
    const { data } = await supabase
      .from("transactions")
      .select(cols("transactions"))
      .eq("user_id", userId)
      .gte("date", since)
      .or("category_id.not.is.null,recurring_bill_id.not.is.null")
      .order("date", { ascending: false })
      .limit(3000);
    return ((data ?? []) as Transaction[]).map(normalizeTx);
  }, [supabase, userId]);

  /**
   * Wszystkie transakcje z zakresu dat – do rozpoznania wydatków już zapisanych (np. z Apple Pay)
   * przy imporcie wyciągu. W odróżnieniu od loadHistory nie filtruje po kategorii ani powiązaniu.
   */
  const loadForDedup = useCallback(
    async (from: string, to: string): Promise<Transaction[]> => {
      if (!userId) return [];
      const { data } = await supabase
        .from("transactions")
        .select(cols("transactions"))
        .eq("user_id", userId)
        .gte("date", from)
        .lte("date", to)
        .limit(3000);
      return ((data ?? []) as Transaction[]).map(normalizeTx);
    },
    [supabase, userId]
  );

  /**
   * Uzupełnia transakcję sugestiami: kategorią (D2, gdy brak) i powiązaniem
   * z rachunkiem stałym (D1, oznaczone jako „suggested” do weryfikacji).
   */
  const withSuggestions = useCallback(
    (
      tx: NewTransaction,
      bills: readonly RecurringBill[],
      history: readonly Transaction[],
      categories: readonly BudgetCategory[],
      allCategoryNames: ReadonlyMap<string, string>
    ): NewTransaction => {
      const next = { ...tx };
      if (!next.category_id) {
        const name = suggestCategoryName(next, history, allCategoryNames);
        const match = name
          ? categories.find((c) => c.name.toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl"))
          : undefined;
        if (match) next.category_id = match.id;
      }
      if (!next.recurring_bill_id) {
        const link = suggestBillLink(next, bills, history);
        if (link) {
          next.recurring_bill_id = link.billId;
          next.link_status = "suggested";
          const bill = bills.find((b) => b.id === link.billId);
          if (!next.category_id && bill?.category_id) next.category_id = bill.category_id;
        }
      }
      return next;
    },
    []
  );

  const addTransaction = useCallback(
    async (tx: NewTransaction) => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("transactions")
        .insert({ ...tx, user_id: userId, description: tx.description.trim().slice(0, 300) })
        .select(cols("transactions"))
        .single();
      if (error || !data) {
        toast.error("Nie udało się dodać transakcji.");
        return null;
      }
      const saved = normalizeTx(data as Transaction);
      if (saved.date >= from && saved.date <= to) setTransactions((list) => [saved, ...list]);
      return saved;
    },
    [supabase, userId, from, to, toast, setTransactions]
  );

  const updateTransaction = useCallback(
    async function save(
      id: string,
      patch: Partial<Omit<Transaction, "id" | "user_id">>,
      isUndo = false
    ): Promise<void> {
      const previous = transactionsRef.current;
      const before = previous.find((t) => t.id === id);
      setTransactions((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      // Tylko kolumny tabeli: pole spoza schematu (np. z niewykonanej migracji) przewróciłoby cały zapis.
      const payload = pickColumns("transactions", patch, ["id", "user_id", "created_at"]);
      const { error } = await supabase.from("transactions").update(payload).eq("id", id);
      if (error) {
        setTransactions(previous);
        toast.error("Nie udało się zapisać transakcji.", { cause: error });
        return;
      }
      if (isUndo) toast.success(UNDONE_EDIT);
      else
        toast.success(
          "Zapisano transakcję",
          before ? undoOptions(() => save(id, previousValues(before, patch), true)) : undefined
        );
    },
    [supabase, transactionsRef, toast, setTransactions]
  );

  /** Ręczne powiązanie (lub zatwierdzenie sugestii) – z niego system uczy się na kolejne miesiące. */
  const linkToBill = useCallback(
    (id: string, billId: string | null) =>
      updateTransaction(id, { recurring_bill_id: billId, link_status: billId ? "manual" : null }),
    [updateTransaction]
  );

  const removeTransaction = useCallback(
    async (id: string) => {
      const index = transactionsRef.current.findIndex((x) => x.id === id);
      const removed = transactionsRef.current[index];
      await deleteWithUndo({
        key: id,
        question: deleteQuestion(removed?.description),
        done: "Usunięto transakcję",
        failed: "Nie udało się usunąć transakcji.",
        hide: () => setTransactions((list) => list.filter((x) => x.id !== id)),
        restore: () => {
          if (removed) setTransactions((list) => restoreAt(list, index, removed, (x) => x.id === id));
        },
        job: { kind: "row", table: "transactions", match: { id: id } },
      });
    },
    [transactionsRef, setTransactions, deleteWithUndo]
  );

  /**
   * Import z CSV: klucz deduplikacji (dzień, kwota, kierunek, opis, kolejność
   * w pliku) + unikalny indeks w bazie – ponowny import tego samego wyciągu
   * nic nie dubluje.
   */
  const importTransactions = useCallback(
    async (rows: NewTransaction[]) => {
      if (!userId || rows.length === 0) return { added: 0, skipped: 0 };
      const seen = new Map<string, number>();
      const prepared = rows.map((r) => {
        const base = importKey(r);
        const n = seen.get(base) ?? 0;
        seen.set(base, n + 1);
        return { ...r, user_id: userId, source: "csv" as const, import_key: importKey(r, n) };
      });
      const { data, error } = await supabase
        .from("transactions")
        .upsert(prepared, { onConflict: "user_id,import_key", ignoreDuplicates: true })
        .select("id");
      if (error) {
        toast.error("Nie udało się zaimportować transakcji.");
        return { added: 0, skipped: 0 };
      }
      const added = data?.length ?? 0;
      await fetchTransactions();
      return { added, skipped: prepared.length - added };
    },
    [supabase, userId, toast, fetchTransactions]
  );

  return {
    transactions,
    loading,
    updatedAt,
    fetchTransactions,
    loadHistory,
    loadForDedup,
    withSuggestions,
    addTransaction,
    updateTransaction,
    linkToBill,
    removeTransaction,
    importTransactions,
  };
}

/** Mapa id → nazwa dla kategorii z kilku lat (do sugestii D2 między latami). */
export function useCategoryNameMap(categories: readonly BudgetCategory[], previous: readonly BudgetCategory[] = []) {
  return useMemo(() => new Map([...previous, ...categories].map((c) => [c.id, c.name])), [categories, previous]);
}
