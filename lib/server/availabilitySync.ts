// lib/server/availabilitySync.ts
//
// Wysyłanie wpisów „Nieobecność” do kalendarzy niedostępności. Uruchamiane w cronie synchronizacji
// kalendarzy (pages/api/calendar/sync-calendars.ts) po imporcie, żeby liczyć na świeżych danych.
// Wyliczenia zakresów są w lib/availability.ts; tutaj jest baza i API dostawców.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ABSENCE_TITLE,
  absenceRanges,
  exclusiveEnd,
  planBlocks,
  shiftDay,
  type BusyEvent,
  type DayRange,
  type ExistingBlock,
} from "@/lib/availability";
import { buildGoogleEventsUrl } from "@/lib/server/googleCalendarApi";
import { fetchWithTimeout } from "@/lib/server/fetchWithTimeout";
import type { ConnectedCalendarRow } from "@/types/connectedCalendars";
import { mapPool } from "@/shared/asyncPool";

/** Zakres, w którym pilnujemy nieobecności: miesiąc wstecz (korekty) i rok do przodu. */
const PAST_DAYS = 30;
const FUTURE_DAYS = 365;
const CALENDAR_CONCURRENCY = 3;

export interface AvailabilitySyncResult {
  created: number;
  updated: number;
  removed: number;
  failed: number;
}

const EMPTY: AvailabilitySyncResult = { created: 0, updated: 0, removed: 0, failed: 0 };

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

interface ProviderApi {
  create: (range: DayRange) => Promise<string | null>;
  update: (remoteEventId: string, range: DayRange) => Promise<boolean>;
  remove: (remoteEventId: string) => Promise<boolean>;
}

/** Wpis całodniowy oznaczony jako zajęty; koniec u obu dostawców jest rozłączny. */
function googleApi(calendarId: string, accessToken: string): ProviderApi {
  const headers = { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" };
  const body = (range: DayRange) =>
    JSON.stringify({
      summary: ABSENCE_TITLE,
      start: { date: range.start_date },
      end: { date: exclusiveEnd(range) },
      transparency: "opaque",
    });

  return {
    create: async (range) => {
      const response = await fetchWithTimeout(buildGoogleEventsUrl(calendarId), {
        method: "POST",
        headers,
        body: body(range),
      });
      if (!response.ok) return null;
      const created = (await response.json()) as { id?: string };
      return created.id ?? null;
    },
    update: async (remoteEventId, range) => {
      const response = await fetchWithTimeout(buildGoogleEventsUrl(calendarId, remoteEventId), {
        method: "PUT",
        headers,
        body: body(range),
      });
      return response.ok;
    },
    remove: async (remoteEventId) => {
      const response = await fetchWithTimeout(buildGoogleEventsUrl(calendarId, remoteEventId), {
        method: "DELETE",
        headers,
      });
      // 410 = wpis już usunięty ręcznie; dla nas to ten sam stan końcowy.
      return response.ok || response.status === 404 || response.status === 410;
    },
  };
}

function outlookApi(calendarId: string, accessToken: string): ProviderApi {
  const headers = { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" };
  const base = "https://graph.microsoft.com/v1.0/me";
  const body = (range: DayRange) =>
    JSON.stringify({
      subject: ABSENCE_TITLE,
      isAllDay: true,
      showAs: "busy",
      start: { dateTime: `${range.start_date}T00:00:00`, timeZone: "Europe/Warsaw" },
      end: { dateTime: `${exclusiveEnd(range)}T00:00:00`, timeZone: "Europe/Warsaw" },
    });

  return {
    create: async (range) => {
      const response = await fetchWithTimeout(`${base}/calendars/${encodeURIComponent(calendarId)}/events`, {
        method: "POST",
        headers,
        body: body(range),
      });
      if (!response.ok) return null;
      const created = (await response.json()) as { id?: string };
      return created.id ?? null;
    },
    update: async (remoteEventId, range) => {
      const response = await fetchWithTimeout(`${base}/events/${remoteEventId}`, {
        method: "PATCH",
        headers,
        body: body(range),
      });
      return response.ok;
    },
    remove: async (remoteEventId) => {
      const response = await fetchWithTimeout(`${base}/events/${remoteEventId}`, { method: "DELETE", headers });
      return response.ok || response.status === 404 || response.status === 410;
    },
  };
}

function providerApi(calendar: ConnectedCalendarRow, accessToken: string): ProviderApi | null {
  if (calendar.provider === "google") return googleApi(calendar.google_calendar_id, accessToken);
  if (calendar.provider === "outlook") return outlookApi(calendar.google_calendar_id, accessToken);
  return null;
}

/** Wydarzenia użytkownika, które mogą oznaczać nieobecność: bez tych z kalendarzy niedostępności. */
async function loadBusyEvents(
  admin: SupabaseClient,
  userId: string,
  availabilityCalendarIds: readonly string[]
): Promise<BusyEvent[]> {
  const from = shiftDay(today(), -PAST_DAYS);
  const to = shiftDay(today(), FUTURE_DAYS);
  const { data, error } = await admin
    .from("events")
    .select("start_time, end_time, show_as, calendar_id")
    .eq("user_id", userId)
    .gte("start_time", from)
    .lte("start_time", to)
    .overrideTypes<(BusyEvent & { calendar_id: string | null })[], { merge: false }>();
  if (error) throw error;
  return (data ?? []).filter((row) => !row.calendar_id || !availabilityCalendarIds.includes(row.calendar_id));
}

async function loadBlocks(admin: SupabaseClient, calendarId: string): Promise<ExistingBlock[]> {
  const { data, error } = await admin
    .from("availability_blocks")
    .select("id, remote_event_id, start_date, end_date")
    .eq("calendar_id", calendarId)
    .overrideTypes<ExistingBlock[], { merge: false }>();
  if (error) throw error;
  return data ?? [];
}

async function applyPlan(
  admin: SupabaseClient,
  userId: string,
  calendar: ConnectedCalendarRow,
  api: ProviderApi,
  ranges: readonly DayRange[]
): Promise<AvailabilitySyncResult> {
  const plan = planBlocks(ranges, await loadBlocks(admin, calendar.id));
  const result: AvailabilitySyncResult = { ...EMPTY };

  for (const range of plan.create) {
    const remoteEventId = await api.create(range);
    if (!remoteEventId) {
      result.failed += 1;
      continue;
    }
    const { error } = await admin.from("availability_blocks").insert({
      user_id: userId,
      calendar_id: calendar.id,
      remote_event_id: remoteEventId,
      start_date: range.start_date,
      end_date: range.end_date,
    });
    if (error) {
      // Wpis u dostawcy powstał, ale nie mamy go u siebie – kasujemy, żeby nie został sierotą.
      await api.remove(remoteEventId);
      result.failed += 1;
      continue;
    }
    result.created += 1;
  }

  for (const block of plan.update) {
    if (!(await api.update(block.remote_event_id, block))) {
      result.failed += 1;
      continue;
    }
    await admin
      .from("availability_blocks")
      .update({ end_date: block.end_date, updated_at: new Date().toISOString() })
      .eq("id", block.id);
    result.updated += 1;
  }

  for (const block of plan.remove) {
    if (!(await api.remove(block.remote_event_id))) {
      result.failed += 1;
      continue;
    }
    await admin.from("availability_blocks").delete().eq("id", block.id);
    result.removed += 1;
  }

  return result;
}

/**
 * Jeden przebieg dla jednego użytkownika: wylicza zakresy nieobecności i doprowadza każdy
 * kalendarz niedostępności do tego stanu. Token pobiera funkcja `accessTokenFor` –
 * cron ma już własny cache odświeżonych tokenów.
 */
export async function syncUserAvailability(
  admin: SupabaseClient,
  userId: string,
  availabilityCalendars: readonly ConnectedCalendarRow[],
  accessTokenFor: (calendar: ConnectedCalendarRow) => Promise<string | null>
): Promise<AvailabilitySyncResult> {
  if (availabilityCalendars.length === 0) return { ...EMPTY };

  const ids = availabilityCalendars.map((c) => c.id);
  const ranges = absenceRanges(await loadBusyEvents(admin, userId, ids));

  const results = await mapPool(availabilityCalendars, CALENDAR_CONCURRENCY, async (calendar) => {
    const accessToken = await accessTokenFor(calendar);
    const api = accessToken ? providerApi(calendar, accessToken) : null;
    if (!api) return { ...EMPTY, failed: 1 };
    try {
      return await applyPlan(admin, userId, calendar, api, ranges);
    } catch (reason) {
      console.error(`[availability] kalendarz ${calendar.id}:`, reason);
      return { ...EMPTY, failed: 1 };
    }
  });

  return results.reduce<AvailabilitySyncResult>(
    (acc, r) => ({
      created: acc.created + r.created,
      updated: acc.updated + r.updated,
      removed: acc.removed + r.removed,
      failed: acc.failed + r.failed,
    }),
    { ...EMPTY }
  );
}
