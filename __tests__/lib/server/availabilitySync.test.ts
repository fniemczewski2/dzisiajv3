// __tests__/lib/server/availabilitySync.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { syncUserAvailability } from "@/lib/server/availabilitySync";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConnectedCalendarRow } from "@/types/connectedCalendars";

const calendar = (overrides: Partial<ConnectedCalendarRow> = {}): ConnectedCalendarRow =>
  ({
    id: "cal-1",
    user_id: "u1",
    provider: "google",
    account_email: "a@example.com",
    google_calendar_id: "praca@group.calendar.google.com",
    access_token: null,
    refresh_token: null,
    expires_at: null,
    availability_only: true,
    ...overrides,
  }) as ConnectedCalendarRow;

interface FakeDb {
  events: { start_time: string; end_time: string; show_as?: string | null; calendar_id?: string | null }[];
  blocks: { id: string; remote_event_id: string; start_date: string; end_date: string }[];
}

/** Atrapa klienta: obsługuje dokładnie te wywołania, których używa availabilitySync. */
function fakeAdmin(db: FakeDb) {
  const inserted: Record<string, unknown>[] = [];
  const updated: Record<string, unknown>[] = [];
  const deleted: string[] = [];

  const admin = {
    from(table: string) {
      if (table === "events") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          lte: () => chain,
          overrideTypes: () => Promise.resolve({ data: db.events, error: null }),
          then: (resolve: (v: unknown) => void) => resolve({ data: db.events, error: null }),
        };
        return chain;
      }
      const chain = {
        select: () => chain,
        eq: (_col: string, value: string) => {
          chain.lastId = value;
          return chain;
        },
        overrideTypes: () => Promise.resolve({ data: db.blocks, error: null }),
        // Zapisy idą wsadowo: insert i upsert dostają tablicę wierszy, delete – listę identyfikatorów.
        insert: async (rows: Record<string, unknown>[]) => {
          inserted.push(...rows);
          return { error: null };
        },
        upsert: async (rows: Record<string, unknown>[]) => {
          updated.push(...rows);
          return { error: null };
        },
        delete: () => ({
          in: async (_col: string, ids: string[]) => {
            deleted.push(...ids);
            return { error: null };
          },
        }),
        lastId: "",
      };
      return chain;
    },
  } as unknown as SupabaseClient;

  return { admin, inserted, updated, deleted };
}

const token = async () => "token-123";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-05-01T09:00:00Z"));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ id: "remote-1" }), { status: 200 }))
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("syncUserAvailability", () => {
  it("bez kalendarzy niedostępności nic nie robi", async () => {
    const { admin } = fakeAdmin({ events: [], blocks: [] });
    expect(await syncUserAvailability(admin, "u1", [], token)).toEqual({
      created: 0,
      updated: 0,
      removed: 0,
      failed: 0,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("wysyła wpis całodniowy oznaczony jako zajęty i zapamiętuje go", async () => {
    const { admin, inserted } = fakeAdmin({
      events: [{ start_time: "2026-05-10T00:00:00+00", end_time: "2026-05-14T23:59:00+00", show_as: "busy" }],
      blocks: [],
    });

    const result = await syncUserAvailability(admin, "u1", [calendar()], token);

    expect(result.created).toBe(1);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(url)).toContain("praca%40group.calendar.google.com/events");
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).toMatchObject({
      summary: "Nieobecność",
      start: { date: "2026-05-10" },
      // Koniec całodniowy jest rozłączny: 14 maja włącznie = 15 maja wyłącznie.
      end: { date: "2026-05-15" },
      transparency: "opaque",
    });
    expect(inserted[0]).toMatchObject({ calendar_id: "cal-1", remote_event_id: "remote-1", end_date: "2026-05-14" });
  });

  it("pomija wydarzenia oznaczone jako dostępny i krótsze niż doba", async () => {
    const { admin } = fakeAdmin({
      events: [
        { start_time: "2026-05-10T00:00:00+00", end_time: "2026-05-14T23:59:00+00", show_as: "free" },
        { start_time: "2026-05-20T08:00:00+00", end_time: "2026-05-20T20:00:00+00", show_as: "busy" },
      ],
      blocks: [],
    });

    const result = await syncUserAvailability(admin, "u1", [calendar()], token);
    expect(result).toEqual({ created: 0, updated: 0, removed: 0, failed: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("usuwa wpis, gdy wydarzenie zniknęło", async () => {
    const { admin, deleted } = fakeAdmin({
      events: [],
      blocks: [{ id: "b1", remote_event_id: "remote-9", start_date: "2026-05-10", end_date: "2026-05-14" }],
    });

    const result = await syncUserAvailability(admin, "u1", [calendar()], token);

    expect(result.removed).toBe(1);
    expect(deleted).toEqual(["b1"]);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect((init as RequestInit).method).toBe("DELETE");
    expect(String(url)).toContain("remote-9");
  });

  it("brak tokenu to błąd kalendarza, nie wywrotka całego przebiegu", async () => {
    const { admin } = fakeAdmin({
      events: [{ start_time: "2026-05-10T00:00:00+00", end_time: "2026-05-14T23:59:00+00" }],
      blocks: [],
    });

    const result = await syncUserAvailability(admin, "u1", [calendar()], async () => null);
    expect(result).toEqual({ created: 0, updated: 0, removed: 0, failed: 1 });
  });

  it("Outlook dostaje wpis całodniowy ze statusem busy", async () => {
    const { admin } = fakeAdmin({
      events: [{ start_time: "2026-05-10T00:00:00+00", end_time: "2026-05-11T12:00:00+00" }],
      blocks: [],
    });

    await syncUserAvailability(admin, "u1", [calendar({ provider: "outlook", google_calendar_id: "AAMk" })], token);

    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(url)).toContain("graph.microsoft.com/v1.0/me/calendars/AAMk/events");
    expect(JSON.parse((init as RequestInit).body as string)).toMatchObject({
      subject: "Nieobecność",
      isAllDay: true,
      showAs: "busy",
    });
  });
});
