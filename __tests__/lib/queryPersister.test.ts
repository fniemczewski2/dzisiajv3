// __tests__/lib/queryPersister.test.ts

import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import type { Query } from "@tanstack/react-query";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { queryPersister, shouldPersistQuery } from "@/lib/queryPersister";

const q = (key: string, status = "success") => ({ queryKey: [key], state: { status } }) as unknown as Query;
const client = (marker: string) =>
  ({ timestamp: 1, buster: marker, clientState: { queries: [], mutations: [] } }) as PersistedClient;

describe("zapis pamięci zapytań w IndexedDB", () => {
  it("zapisuje dane użytkownika, pomija dane na żywo i błędy", () => {
    expect(shouldPersistQuery(q("tasks"))).toBe(true);
    expect(shouldPersistQuery(q("train-status"))).toBe(false);
    expect(shouldPersistQuery(q("nearby-departures"))).toBe(false);
    expect(shouldPersistQuery(q("news"))).toBe(false);
    expect(shouldPersistQuery(q("tasks", "error"))).toBe(false);
  });

  it("zapisuje najwyżej raz na sekundę (ostatni stan) i odtwarza zapis", async () => {
    vi.useFakeTimers();
    queryPersister.persistClient(client("a"));
    queryPersister.persistClient(client("b"));
    await vi.advanceTimersByTimeAsync(1100);
    vi.useRealTimers();
    await vi.waitFor(async () => expect((await queryPersister.restoreClient())?.buster).toBe("b"));
  });

  it("usunięcie (wylogowanie) kasuje zapis i zaplanowany zapis", async () => {
    queryPersister.persistClient(client("c"));
    await queryPersister.removeClient();
    expect(await queryPersister.restoreClient()).toBeUndefined();
  });
});

describe("poczta nie jest utrwalana", () => {
  it("zapytania z kluczem mail zostają tylko w pamięci", async () => {
    const { shouldPersistQuery } = await import("@/lib/queryPersister");
    const query = (key: unknown[]) => ({ queryKey: key, state: { status: "success" } }) as never;
    expect(shouldPersistQuery(query(["mail", "message", "acc", "m1"]))).toBe(false);
    expect(shouldPersistQuery(query(["mail", "accounts"]))).toBe(false);
  });
});

describe("dane uczestników ankiet zapisów zostają tylko w pamięci", () => {
  it.each(["meeting-poll-bookings", "public-signup-slots"])("%s nie jest utrwalane w IndexedDB", (key) => {
    expect(shouldPersistQuery(q(key))).toBe(false);
  });
});

describe("dane o zdrowiu nie są utrwalane w przeglądarce (art. 9 RODO)", () => {
  it.each(["health-daily", "health-workouts", "health-heart-rate", "health-sleep"])(
    "%s zostaje tylko w pamięci",
    (key) => {
      expect(shouldPersistQuery(q(key))).toBe(false);
    }
  );
});
