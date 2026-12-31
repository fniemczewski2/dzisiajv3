// __tests__/hooks/useCrudResource.test.ts
//
// Wspólny CRUD dla 10 modułów: pobranie, optymistyczne dodanie z cofnięciem
// przy błędzie i komunikat dla konkretnego błędu bazy (describeError).

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

type Row = { id: string; user_id: string; name: string };

const db = {
  rows: [] as Row[],
  insertResult: { data: null as unknown, error: null as unknown },
  updates: [] as unknown[],
  deleted: [] as unknown[],
  deleteError: null as unknown,
};
const toast = {
  success: vi.fn((_message: string, _options?: NotificationOptions) => undefined),
  error: vi.fn(),
  info: vi.fn(),
  confirm: vi.fn(() => Promise.resolve(true)),
};

function from() {
  const select = {
    eq: () => select,
    order: () => select,
    abortSignal: () => Promise.resolve({ data: db.rows, error: null }),
  };
  return {
    select: () => select,
    update: (payload: unknown) => {
      db.updates.push(payload);
      return { eq: () => Promise.resolve({ error: null }) };
    },
    delete: () => ({
      eq: (_col: string, id: unknown) => {
        db.deleted.push(id);
        return Promise.resolve({ error: db.deleteError });
      },
    }),
    insert: () => ({ select: () => ({ single: () => Promise.resolve(db.insertResult) }) }),
  };
}

// Stałe obiekty – jak w AuthProvider (useMemo); nowy obiekt przy każdym renderze wymuszałby ponowne pobieranie.
const auth = { supabase: { from }, user: { id: "00000000-0000-4000-8000-0000000000aa" } };
vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast }) }));

import { clearPendingDeletes, flushPendingDeletes } from "@/lib/pendingDeletes";
import type { NotificationOptions } from "@/types/toasts";
import { useCrudResource } from "@/hooks/db/useCrudResource";

const messages = {
  fetchError: "Błąd pobierania.",
  added: "Dodano.",
  addError: "Nie dodano.",
  edited: "Zapisano.",
  editError: "Nie zapisano.",
  deleted: "Usunięto.",
  deleteError: "Nie usunięto.",
  confirmDelete: "Usunąć?",
};

function useThings(describeError?: (e: unknown) => string | undefined) {
  return useCrudResource<Row, { name: string }>({ table: "products", messages, describeError });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.rows = [{ id: "1", user_id: "x", name: "Pierwszy" }];
  db.insertResult = { data: null, error: null };
  db.updates = [];
  db.deleted = [];
  db.deleteError = null;
  clearPendingDeletes();
});

/** Kliknięcie „Cofnij” w ostatnim toaście sukcesu. */
const undoLast = () => toast.success.mock.calls.at(-1)?.[1]?.action?.onClick();

describe("useCrudResource", () => {
  it("pobiera wiersze właściciela", async () => {
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0].name).toBe("Pierwszy");
  });

  it("dodaje optymistycznie i podmienia wpis na wiersz z bazy", async () => {
    db.insertResult = { data: { id: "2", user_id: "x", name: "Nowy" }, error: null };
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      await result.current.add({ name: "Nowy" });
    });
    expect(result.current.items.map((r) => r.id)).toEqual(["2", "1"]);
    expect(toast.success).toHaveBeenCalledWith("Dodano.");
  });

  it("przy błędzie wycofuje wpis i pokazuje komunikat z describeError", async () => {
    db.insertResult = { data: null, error: { code: "23505", message: "duplicate" } };
    const { result } = renderHook(() =>
      useThings((e) => ((e as { code?: string }).code === "23505" ? "Taki wpis już istnieje." : undefined))
    );
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    let created: unknown;
    await act(async () => {
      created = await result.current.add({ name: "Duplikat" });
    });
    expect(created).toBeUndefined();
    expect(result.current.items.map((r) => r.id)).toEqual(["1"]);
    expect(toast.error).toHaveBeenCalledWith(
      "Taki wpis już istnieje.",
      expect.objectContaining({ cause: expect.anything() })
    );
  });

  it("usuwa dopiero po oknie na cofnięcie, a pobranie w trakcie nie przywraca wiersza", async () => {
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      expect(await result.current.remove("1")).toBe(true);
    });
    expect(result.current.items).toEqual([]);
    expect(db.deleted).toEqual([]);
    await act(async () => {
      await result.current.refetch();
    });
    expect(result.current.items).toEqual([]);
    await act(async () => {
      await flushPendingDeletes();
    });
    expect(db.deleted).toEqual(["1"]);
  });

  it("„Cofnij” po usunięciu przywraca wiersz i niczego nie wysyła do bazy", async () => {
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      await result.current.remove("1");
    });
    await act(async () => undoLast());
    await waitFor(() => expect(result.current.items.map((r) => r.id)).toEqual(["1"]));
    await act(async () => {
      await flushPendingDeletes();
    });
    expect(db.deleted).toEqual([]);
  });

  it("odmowa potwierdzenia niczego nie zmienia", async () => {
    toast.confirm.mockResolvedValueOnce(false);
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      expect(await result.current.remove("1")).toBe(false);
    });
    expect(result.current.items).toHaveLength(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("nieudane usunięcie przywraca wiersz i pokazuje błąd", async () => {
    db.deleteError = { message: "RLS" };
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      await result.current.remove("1");
      await flushPendingDeletes();
    });
    expect(result.current.items.map((r) => r.id)).toEqual(["1"]);
    expect(toast.error).toHaveBeenCalledWith("Nie usunięto.", expect.anything());
  }, 10_000);

  it("„Cofnij” po edycji zapisuje poprzednie wartości tylko zmienionych pól", async () => {
    const { result } = renderHook(() => useThings());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(async () => {
      await result.current.patch("1", { name: "Drugi" });
    });
    expect(result.current.items[0].name).toBe("Drugi");
    await act(async () => undoLast());
    await waitFor(() => expect(result.current.items[0].name).toBe("Pierwszy"));
    expect(db.updates).toEqual([{ name: "Drugi" }, { name: "Pierwszy" }]);
    // Samo cofnięcie nie proponuje kolejnego „Cofnij”.
    expect(toast.success).toHaveBeenLastCalledWith("Cofnięto zmianę", undefined);
  });
});
