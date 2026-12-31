// @vitest-environment jsdom
// __tests__/lib/pendingDeletes.test.ts
//
// Usunięcie przetrwa zamknięcie aplikacji: zapis w localStorage, ukrycie wiersza po starcie, dokończenie
// po oknie „Cofnij”; brak sieci zostawia zapis, a odmowa bazy przywraca wiersz.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USER_LOCAL_STORAGE_KEYS } from "@/config/storage";
import { PENDING_DELETE_REPLAY_MS } from "@/config/timing";
import type { DeleteJob } from "@/lib/deleteJobs";

const KEY = USER_LOCAL_STORAGE_KEYS.pendingDeletes;
const job: DeleteJob = { kind: "row", table: "notes", match: { id: "n1" } };
const entry = { key: "n1", userId: "u1", job };
const rows = [{ id: "n1" }, { id: "n2" }];
const networkError = new TypeError("Failed to fetch");

/** Nowe uruchomienie aplikacji: świeży moduł, ten sam localStorage. */
const start = async () => {
  vi.resetModules();
  return import("@/lib/pendingDeletes");
};
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "[]") as { key: string }[];

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("pendingDeletes – zamknięcie aplikacji", () => {
  it("po ponownym uruchomieniu wiersz jest ukryty, a usunięcie dokańcza się po oknie „Cofnij”", async () => {
    const before = await start();
    before.schedulePendingDelete(entry, vi.fn());
    const after = await start();
    expect(after.withoutDeleted(rows)).toEqual([{ id: "n2" }]);
    const execute = vi.fn(async () => undefined);

    const early = await after.replayStoredDeletes("u1", execute);
    expect(execute).not.toHaveBeenCalled();
    expect(early.retryIn).toBe(PENDING_DELETE_REPLAY_MS);

    vi.setSystemTime(Date.now() + PENDING_DELETE_REPLAY_MS);
    const late = await after.replayStoredDeletes("u1", execute);
    expect(execute).toHaveBeenCalledWith(job);
    expect(late.done).toHaveLength(1);
    expect(stored()).toEqual([]);
    expect(after.withoutDeleted(rows)).toEqual([{ id: "n2" }]);
  });

  it("udane usunięcie i „Cofnij” czyszczą zapis", async () => {
    const registry = await start();
    registry.schedulePendingDelete(entry, async () => undefined);
    await registry.flushPendingDeletes();
    expect(stored()).toEqual([]);
    registry.schedulePendingDelete(entry, vi.fn());
    expect(registry.cancelPendingDelete("n1")).toBe(true);
    expect(stored()).toEqual([]);
    expect(registry.withoutDeleted(rows)).toEqual(rows);
  });

  it("przerwane żądanie: wiersz zostaje ukryty, a zapis czeka na sieć", async () => {
    const registry = await start();
    registry.schedulePendingDelete(entry, () => Promise.reject(networkError));
    await registry.flushPendingDeletes();
    expect(stored().map((e) => e.key)).toEqual(["n1"]);
    expect(registry.withoutDeleted(rows)).toEqual([{ id: "n2" }]);

    vi.setSystemTime(Date.now() + PENDING_DELETE_REPLAY_MS);
    await registry.replayStoredDeletes("u1", () => Promise.reject(networkError));
    expect(stored()).toHaveLength(1);
  });

  it("odmowa bazy przywraca wiersz i kończy próby", async () => {
    const before = await start();
    before.schedulePendingDelete(entry, vi.fn());
    const after = await start();
    vi.setSystemTime(Date.now() + PENDING_DELETE_REPLAY_MS);
    const result = await after.replayStoredDeletes("u1", () => Promise.reject(new Error("RLS")));
    expect(result.failed).toHaveLength(1);
    expect(stored()).toEqual([]);
    expect(after.withoutDeleted(rows)).toEqual(rows);
  });

  it("nie wykonuje usunięć innej osoby, a cofnięcie w drugiej karcie odsłania wiersz", async () => {
    const before = await start();
    before.schedulePendingDelete(entry, vi.fn());
    const other = await start();
    expect(other.withoutDeleted(rows)).toHaveLength(1);
    vi.setSystemTime(Date.now() + PENDING_DELETE_REPLAY_MS);
    const execute = vi.fn(async () => undefined);
    await other.replayStoredDeletes("u2", execute);
    expect(execute).not.toHaveBeenCalled();

    before.cancelPendingDelete("n1");
    await other.replayStoredDeletes("u1", execute);
    expect(other.withoutDeleted(rows)).toEqual(rows);
  });

  it("dane z IndexedDB tracą usunięty wiersz: lista, obiekt z listą i zadania z id liczbowym", async () => {
    const registry = await start();
    registry.schedulePendingDelete(entry, vi.fn());
    registry.schedulePendingDelete({ ...entry, key: registry.taskDeleteKey(7) }, vi.fn());
    expect(registry.pruneDeleted(["notes", "u1"], rows)).toEqual([{ id: "n2" }]);
    expect(registry.pruneDeleted(["quick_notes"], { notes: rows, available: true })).toEqual({
      notes: [{ id: "n2" }],
      available: true,
    });
    expect(registry.pruneDeleted(["tasks", "u1"], [{ id: 7 }, { id: 8 }])).toEqual([{ id: 8 }]);
    expect(registry.pruneDeleted(["movies"], [{ id: 7 }])).toEqual([{ id: 7 }]);
  });
});
