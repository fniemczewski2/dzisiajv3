// pages/api/calendar/sync-calendars.ts
import { PAGING } from "@/config/server";
import { NextApiRequest, NextApiResponse } from "next";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { verifyCronRequest } from "@/lib/server/cronAuth";
import { encryptToken, decryptToken } from "@/lib/server/tokenCrypto";
import { refreshGoogleToken, refreshOutlookToken } from "@/lib/server/oauthTokens";
import { fetchWithTimeout } from "@/lib/server/fetchWithTimeout";
import { buildGoogleEventsUrl } from "@/lib/server/googleCalendarApi";
import { toSupabaseTime, outlookToSupabaseTime } from "@/lib/server/calendarTime";
import { findMeetingLinks, meetingPlace } from "@/lib/meetingLinks";
import { ConnectedCalendarRow, TokenCache, MainAccountsCache } from "@/types/connectedCalendars";
import { GoogleEventsListResponse } from "@/types/googleCalendar";
import { OutlookEventsResponse } from "@/types/outlookCalendar";

import { mapPool, chunk, forEachPage } from "@/shared/asyncPool";
import { syncUserAvailability, type AvailabilitySyncResult } from "@/lib/server/availabilitySync";
import { cols } from "@/lib/db/columns";

interface ImportedEventRow {
  user_id: string;
  calendar_id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  place: string;
  repeat: "none";
  google_event_id: string;
  /** Kategoria kalendarza (connected_calendars.category) – nadaje kolor w aplikacji. */
  category: string | null;
}

async function upsertImportedEvents(rows: ImportedEventRow[]): Promise<number> {
  if (rows.length === 0) return 0;

  const { error } = await supabaseAdmin().from("events").upsert(rows, { onConflict: "calendar_id,google_event_id" });

  if (error) {
    throw new Error(`events upsert: ${error.message}`);
  }
  return rows.length;
}

async function deleteStaleEvents(
  calendarId: string,
  seenIds: Set<string>,
  timeMin: Date,
  timeMax: Date
): Promise<number> {
  const staleIds: string[] = [];

  for (let from = 0; ; from += PAGING.calendarSyncPage) {
    const { data, error } = await supabaseAdmin()
      .from("events")
      .select("id, google_event_id")
      .eq("calendar_id", calendarId)
      .not("google_event_id", "is", null)
      .gte("start_time", timeMin.toISOString())
      .lt("start_time", timeMax.toISOString())
      .order("id")
      .range(from, from + PAGING.calendarSyncPage - 1);
    if (error) throw new Error(`events stale lookup: ${error.message}`);

    for (const row of data ?? []) {
      if (!seenIds.has(row.google_event_id as string)) staleIds.push(row.id as string);
    }
    if (!data || data.length < PAGING.calendarSyncPage) break;
  }

  await mapPool(chunk(staleIds, PAGING.calendarSyncDeleteChunk), 3, async (ids) => {
    const { error } = await supabaseAdmin().from("events").delete().in("id", ids);
    if (error) throw new Error(`events stale delete: ${error.message}`);
  });
  return staleIds.length;
}

async function loadAllConnectedCalendars(): Promise<ConnectedCalendarRow[]> {
  const all: ConnectedCalendarRow[] = [];
  for (let from = 0; ; from += PAGING.calendarSyncPage) {
    const { data, error } = await supabaseAdmin()
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .order("id")
      .range(from, from + PAGING.calendarSyncPage - 1)
      .overrideTypes<ConnectedCalendarRow[], { merge: false }>();
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < PAGING.calendarSyncPage) break;
  }
  return all;
}

async function getAccessToken(
  acc: ConnectedCalendarRow,
  accounts: ConnectedCalendarRow[],
  tokenCache: TokenCache,
  mainAccountsCache: MainAccountsCache
): Promise<string | null> {
  const mainAcc = accounts.find(
    (a) =>
      a.user_id === acc.user_id &&
      a.account_email === acc.account_email &&
      a.google_calendar_id === "@account_connection" &&
      a.provider === acc.provider
  );
  const storedRefreshToken = decryptToken(mainAcc?.refresh_token);
  if (!storedRefreshToken || !mainAcc) return null;

  const cacheKey = `${acc.user_id}:${acc.provider}:${mainAcc.account_email}`;
  if (tokenCache[cacheKey]) return tokenCache[cacheKey];

  let accessToken = "";
  if (acc.provider === "google") {
    accessToken = (await refreshGoogleToken(storedRefreshToken)) || "";
  } else if (acc.provider === "outlook") {
    const tokenData = await refreshOutlookToken(storedRefreshToken);
    accessToken = tokenData?.access_token ?? "";
  }

  if (accessToken) {
    tokenCache[cacheKey] = accessToken;
    mainAccountsCache[cacheKey] = mainAcc;

    if (mainAcc.sync_error) {
      await supabaseAdmin().from("connected_calendars").update({ sync_error: null }).eq("id", mainAcc.id);
    }
  } else {
    await supabaseAdmin()
      .from("connected_calendars")
      .update({ sync_error: "token_refresh_failed" })
      .eq("id", mainAcc.id);
  }
  return accessToken || null;
}

function buildGoogleEventRows(
  items: GoogleEventsListResponse["items"],
  acc: ConnectedCalendarRow,
  isBirthdayVirtual: boolean
): ImportedEventRow[] {
  const rows: ImportedEventRow[] = [];
  for (const ev of items || []) {
    if (ev.status === "cancelled" || !ev.start || !ev.end) continue;
    const isBirthdayEvent = ev.eventType === "birthday";
    if (isBirthdayVirtual !== isBirthdayEvent) continue;

    rows.push({
      user_id: acc.user_id,
      calendar_id: acc.id,
      title: ev.summary || "(bez tytułu)",
      description: ev.description || "",
      start_time: toSupabaseTime(ev.start),
      end_time: toSupabaseTime(ev.end, true),
      place: meetingPlace(ev.location, findMeetingLinks(ev.location, ev.description)),
      repeat: "none",
      google_event_id: ev.id,
      category: acc.category ?? null,
    });
  }
  return rows;
}

interface CalendarSyncResult {
  imported: number;
  removed: number;
}

async function syncGoogleCalendar(
  acc: ConnectedCalendarRow,
  accessToken: string,
  timeMin: Date,
  timeMax: Date
): Promise<CalendarSyncResult> {
  let imported = 0;
  const seenIds = new Set<string>();
  const isBirthdayVirtual = acc.google_calendar_id === "google_birthdays";
  const targetCalendarId = isBirthdayVirtual ? "primary" : acc.google_calendar_id || "primary";

  const url = new URL(buildGoogleEventsUrl(targetCalendarId));
  url.searchParams.set("timeMin", timeMin.toISOString());
  url.searchParams.set("timeMax", timeMax.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("maxResults", "2500");
  if (isBirthdayVirtual) url.searchParams.set("eventTypes", "birthday");

  await forEachPage(async (pageToken) => {
    const fetchUrl = new URL(url.toString());
    if (pageToken) fetchUrl.searchParams.set("pageToken", pageToken);

    const googleRes = await fetchWithTimeout(fetchUrl.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!googleRes.ok) {
      throw new Error(`Google fetch failed for calendar ${acc.id}: ${googleRes.status}`);
    }
    const data: GoogleEventsListResponse = await googleRes.json();

    const rows = buildGoogleEventRows(data.items, acc, isBirthdayVirtual);
    rows.forEach((r) => seenIds.add(r.google_event_id));
    imported += await upsertImportedEvents(rows);
    return data.nextPageToken;
  });

  const removed = await deleteStaleEvents(acc.id, seenIds, timeMin, timeMax);
  return { imported, removed };
}

async function syncOutlookCalendar(
  acc: ConnectedCalendarRow,
  accessToken: string,
  timeMin: Date,
  timeMax: Date
): Promise<CalendarSyncResult> {
  let imported = 0;
  const seenIds = new Set<string>();
  const firstUrl = `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(acc.google_calendar_id)}/calendarView?startDateTime=${timeMin.toISOString()}&endDateTime=${timeMax.toISOString()}&$top=100`;

  // Kolejne strony Microsoft Graph: kursorem jest pełny adres następnej strony (@odata.nextLink).
  await forEachPage(async (nextLink) => {
    const fetchUrl = nextLink ?? firstUrl;
    const msRes: Response = await fetchWithTimeout(fetchUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Prefer: 'outlook.timezone="UTC"' },
    });

    if (!msRes.ok) {
      throw new Error(`Outlook fetch failed for calendar ${acc.id}: ${msRes.status}`);
    }
    const data: OutlookEventsResponse = await msRes.json();

    const rows: ImportedEventRow[] = [];
    for (const ev of data.value || []) {
      if (ev.isCancelled) continue;

      rows.push({
        user_id: acc.user_id,
        calendar_id: acc.id,
        title: ev.subject || "(bez tytułu)",
        description: ev.bodyPreview || "",
        start_time: outlookToSupabaseTime(ev.start.dateTime),
        end_time: outlookToSupabaseTime(ev.end.dateTime),
        place: meetingPlace(ev.location?.displayName, findMeetingLinks(ev.location?.displayName, ev.bodyPreview)),
        repeat: "none",
        google_event_id: ev.id,
        category: acc.category ?? null,
      });
    }
    rows.forEach((r) => seenIds.add(r.google_event_id));
    imported += await upsertImportedEvents(rows);
    return data["@odata.nextLink"];
  });

  const removed = await deleteStaleEvents(acc.id, seenIds, timeMin, timeMax);
  return { imported, removed };
}

async function updateMainTokens(tokenCache: TokenCache, mainAccountsCache: MainAccountsCache) {
  await mapPool(Object.entries(tokenCache), 5, async ([key, token]) => {
    const mainAcc = mainAccountsCache[key];
    if (!mainAcc) return;
    await supabaseAdmin()
      .from("connected_calendars")
      .update({ access_token: encryptToken(token), expires_at: new Date(Date.now() + 3600000).toISOString() })
      .eq("id", mainAcc.id);
  });
}
/** Wpisy „Nieobecność” w kalendarzach niedostępności – osobno dla każdego użytkownika. */
async function syncAvailability(
  accounts: readonly ConnectedCalendarRow[],
  accessTokenFor: (calendar: ConnectedCalendarRow) => Promise<string | null>
): Promise<AvailabilitySyncResult> {
  const byUser = new Map<string, ConnectedCalendarRow[]>();
  for (const account of accounts) {
    if (!account.availability_only || account.google_calendar_id === "@account_connection") continue;
    const list = byUser.get(account.user_id) ?? [];
    list.push(account);
    byUser.set(account.user_id, list);
  }
  if (byUser.size === 0) return { created: 0, updated: 0, removed: 0, failed: 0 };

  const admin = supabaseAdmin();
  const results = await mapPool([...byUser.entries()], 3, async ([userId, calendars]) => {
    try {
      return await syncUserAvailability(admin, userId, calendars, accessTokenFor);
    } catch (reason) {
      console.error(`[sync-calendars] nieobecności użytkownika ${userId}:`, reason);
      return { created: 0, updated: 0, removed: 0, failed: calendars.length };
    }
  });

  return results.reduce(
    (acc, r) => ({
      created: acc.created + r.created,
      updated: acc.updated + r.updated,
      removed: acc.removed + r.removed,
      failed: acc.failed + r.failed,
    }),
    { created: 0, updated: 0, removed: 0, failed: 0 }
  );
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Metoda niedozwolona." });

  if (!verifyCronRequest(req)) {
    return res.status(401).json({ error: "Brak autoryzacji." });
  }

  const CONCURRENCY_LIMIT = 5;

  try {
    const accounts = await loadAllConnectedCalendars();
    if (accounts.length === 0) return res.json({ message: "Brak kont do synchronizacji." });

    // Kalendarze niedostępności są jednokierunkowe: nic z nich nie importujemy (lib/availability.ts).
    const targets = accounts.filter((a) => a.google_calendar_id !== "@account_connection" && !a.availability_only);
    const tokenCache: TokenCache = {};
    const mainAccountsCache: MainAccountsCache = {};

    const timeMin = new Date();
    timeMin.setMonth(timeMin.getMonth() - 1);
    const timeMax = new Date();
    timeMax.setFullYear(timeMax.getFullYear() + 1);

    const noop: CalendarSyncResult = { imported: 0, removed: 0 };
    // Kalendarze jednego konta przetwarzane równolegle współdzielą jedno odświeżenie tokenu (także nieudane):
    // cache wartości wypełnia się dopiero po odpowiedzi dostawcy, więc bez tego każdy kalendarz odświeżałby token osobno.
    const tokenRequests = new Map<string, Promise<string | null>>();
    const sharedAccessToken = (acc: ConnectedCalendarRow): Promise<string | null> => {
      const key = `${acc.user_id}:${acc.provider}:${acc.account_email}`;
      let request = tokenRequests.get(key);
      if (!request) {
        request = getAccessToken(acc, accounts, tokenCache, mainAccountsCache);
        tokenRequests.set(key, request);
      }
      return request;
    };
    const processAccount = async (acc: ConnectedCalendarRow): Promise<CalendarSyncResult> => {
      const accessToken = await sharedAccessToken(acc);
      if (!accessToken) return noop;

      if (acc.provider === "google") return syncGoogleCalendar(acc, accessToken, timeMin, timeMax);
      if (acc.provider === "outlook") return syncOutlookCalendar(acc, accessToken, timeMin, timeMax);
      return noop;
    };

    let totalImported = 0;
    let totalRemoved = 0;
    const failedAccounts: string[] = [];

    await mapPool(targets, CONCURRENCY_LIMIT, async (acc) => {
      try {
        const result = await processAccount(acc);
        totalImported += result.imported;
        totalRemoved += result.removed;
      } catch (reason) {
        console.error(`[sync-calendars] Synchronizacja konta ${acc.id} nie powiodła się:`, reason);
        failedAccounts.push(acc.id);
      }
    });

    // Kalendarze niedostępności: po imporcie wiemy już, które dni są zajęte (także z kalendarzy zewnętrznych).
    const availability = await syncAvailability(accounts, sharedAccessToken);

    await updateMainTokens(tokenCache, mainAccountsCache);

    return res.json({
      success: failedAccounts.length === 0,
      imported: totalImported,
      removed: totalRemoved,
      failedAccounts,
      availability,
    });
  } catch (error) {
    console.error("[sync-calendars] Nieoczekiwany błąd:", error);
    return res.status(500).json({ error: "Synchronizacja nie powiodła się." });
  }
}
