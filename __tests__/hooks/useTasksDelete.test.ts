// __tests__/hooks/useTasksDelete.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), confirm: vi.fn(), choose: vi.fn() };
const updates: Record<string, unknown>[] = [];
const deletes: unknown[] = [];

const supabase = {
  from: () => ({
    select: () => {
      const b: Record<string, unknown> = {};
      for (const m of ["or", "gte", "lte", "neq"]) b[m] = () => b;
      b.abortSignal = () => Promise.resolve({ data: [], error: null });
      return b;
    },
    update: (payload: Record<string, unknown>) => {
      updates.push(payload);
      return { eq: () => Promise.resolve({ error: null }) };
    },
    delete: () => ({
      eq: (_col: string, id: unknown) => {
        deletes.push(id);
        return Promise.resolve({ error: null });
      },
    }),
  }),
};

const auth = { user: { id: "00000000-0000-4000-8000-0000000000aa" }, supabase };
const settingsValue = { settings: { show_completed: true, sort_order: "priority" } };
const toastValue = { toast };
const retry = (fn: () => unknown) => fn();

vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("@/hooks/db/useSettings", () => ({ useSettings: () => settingsValue }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => toastValue }));
vi.mock("@/hooks/useRetry", () => ({ useRetry: () => retry }));
vi.mock("@/hooks/db/useSlackTasks", () => ({ triggerSlackSync: () => {} }));

import { useTasks } from "@/hooks/db/useTasks";
import { UNDO_WINDOW_MS } from "@/config/timing";
import type { Task } from "@/types/tasks";

const task = {
  id: "7",
  title: "Podlewanie",
  status: "done",
  due_date: "2030-05-15",
  priority: 3,
  is_recurring: true,
  repeat_days: 7,
} as unknown as Task;

async function remove() {
  const { result } = renderHook(() => useTasks());
  let outcome: unknown;
  await act(async () => {
    outcome = await result.current.deleteTask(task.id, task);
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS);
  });
  return outcome;
}

beforeEach(() => {
  vi.useFakeTimers();
  updates.length = 0;
  deletes.length = 0;
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

describe("useTasks.deleteTask – zadanie cykliczne", () => {
  it("„Tylko ten termin” przesuwa zadanie i nie usuwa wiersza", async () => {
    toast.choose.mockResolvedValue("alt");
    expect(await remove()).toBe("skipped");
    expect(updates[0]).toMatchObject({ due_date: "2030-05-22", status: "pending", skipped_dates: ["2030-05-15"] });
    expect(deletes).toEqual([]);
  });

  it("„Całą serię” usuwa wiersz po oknie na cofnięcie, bez drugiego pytania", async () => {
    toast.choose.mockResolvedValue("confirm");
    expect(await remove()).toBe("deleted");
    expect(deletes).toEqual(["7"]);
    expect(updates).toEqual([]);
    expect(toast.confirm).not.toHaveBeenCalled();
  });

  it("Anuluj / Escape niczego nie zmienia", async () => {
    toast.choose.mockResolvedValue(null);
    expect(await remove()).toBe("cancelled");
    expect(deletes).toEqual([]);
    expect(updates).toEqual([]);
  });
});
