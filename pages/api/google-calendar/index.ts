// pages/api/google-calendar/index.ts

import type { NextApiRequest, NextApiResponse } from "next";
import { findMeetingLinks, meetingPlace } from "@/lib/meetingLinks";
import { GOOGLE_CALENDAR_SCOPES } from "@/lib/server/googleScopes";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { encryptToken, decryptToken } from "@/lib/server/tokenCrypto";
import { refreshGoogleToken } from "@/lib/server/oauthTokens";
import { buildGoogleEventsUrl } from "@/lib/server/googleCalendarApi";
import { toSupabaseTime, warsawNaiveToRFC3339 } from "@/lib/server/calendarTime";
import { ConnectedCalendarRow } from "@/types/connectedCalendars";
import { GoogleEventsListResponse, GoogleCalendarListResponse, GoogleCalendarEvent } from "@/types/googleCalendar";
import { ExternalCalendar } from "@/types/events";

import { mapPool, chunk, forEachPage } from "@/shared/asyncPool";
import { resolveExportTarget, canAttachToTarget } from "@/lib/server/exportTarget";
import { publicEnv, serverEnv } from "@/config/env";
import { cols } from "@/lib/db/columns";
import { enforceRateLimit } from "@/lib/server/rateLimit";

function getRedirectUri(): string {
  return `${publicEnv.appUrl}/api/google-calendar/callback`;
}

/** Klient Supabase działający w imieniu użytkownika (klucz publiczny + jego JWT, więc obowiązuje RLS). */
function userSupabase(token?: string) {
  return createClient(
    publicEnv.supabaseUrl,
    publicEnv.supabasePublishableKey,
    token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : undefined
  );
}

async function getUserFromBearer(req: NextApiRequest) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  const {
    data: { user },
    error,
  } = await userSupabase(token).auth.getUser(token);
  if (error || !user) return null;
  return { user, token };
}

type AuthContext = NonNullable<Awaited<ReturnType<typeof getUserFromBearer>>>;

async function getValidGoogleToken(auth: AuthContext, accountId?: string): Promise<string | null> {
  const sb = userSupabase(auth.token);
  let targetEmail: string | null = null;

  if (accountId) {
    const { data: calInfo } = await sb
      .from("connected_calendars")
      .select("account_email")
      .eq("id", accountId)
      .eq("user_id", auth.user.id)
      .maybeSingle<Pick<ConnectedCalendarRow, "account_email">>();
    if (!calInfo) return null;
    targetEmail = calInfo.account_email;
  }

  let query = sb
    .from("connected_calendars")
    .select("id, access_token, refresh_token, expires_at, account_email")
    .eq("user_id", auth.user.id)
    .eq("provider", "google")
    .eq("google_calendar_id", "@account_connection");

  if (targetEmail) query = query.eq("account_email", targetEmail);

  const { data } = await query
    .limit(1)
    .maybeSingle<
      Pick<ConnectedCalendarRow, "id" | "access_token" | "refresh_token" | "expires_at" | "account_email">
    >();

  if (!data) return null;

  const storedAccessToken = decryptToken(data.access_token);
  if (data.expires_at && Date.now() < new Date(data.expires_at).getTime() - 60_000) {
    return storedAccessToken;
  }

  const storedRefreshToken = decryptToken(data.refresh_token);
  if (!storedRefreshToken) return null;

  const fresh = await refreshGoogleToken(storedRefreshToken);
  if (!fresh) return null;

  await sb
    .from("connected_calendars")
    .update({ access_token: encryptToken(fresh), expires_at: new Date(Date.now() + 3_600_000).toISOString() })
    .eq("id", data.id);

  return fresh;
}

function handleAuthUrl(res: NextApiResponse) {
  const nonce = randomBytes(24).toString("base64url");
  res.setHeader("Set-Cookie", `gcal_oauth_state=${nonce}; HttpOnly; Secure; SameSite=Lax; Max-Age=600; Path=/`);

  const scopes = GOOGLE_CALENDAR_SCOPES.join(" ");

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", serverEnv.google.require().clientId);
  url.searchParams.set("redirect_uri", getRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scopes);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent select_account");
  url.searchParams.set("state", nonce);

  return res.json({ url: url.toString() });
}

async function handleListCalendars(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const sb = userSupabase(auth.token);
  const { data: mainAccounts } = await sb
    .from("connected_calendars")
    .select("id, account_email")
    .eq("user_id", auth.user.id)
    .eq("provider", "google")
    .eq("google_calendar_id", "@account_connection")
    .overrideTypes<Pick<ConnectedCalendarRow, "id" | "account_email">[], { merge: false }>();

  if (!mainAccounts || mainAccounts.length === 0) return res.json({ connected: false, calendars: [] });

  const allCalendars: ExternalCalendar[] = [];

  await mapPool(mainAccounts, 3, async (mainAcc) => {
    const accessToken = await getValidGoogleToken(auth, mainAcc.id);
    if (!accessToken) return;

    const r = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (r.ok) {
      const data: GoogleCalendarListResponse = await r.json();

      const items = data.items?.filter((c) => !c.id.includes("addressbook#birthdays")) || [];

      items.forEach((c) =>
        allCalendars.push({ id: c.id, summary: c.summary ?? "", primary: c.primary, primaryAccountId: mainAcc.id })
      );

      allCalendars.push({
        id: "google_birthdays",
        summary: "Urodziny",
        primary: false,
        primaryAccountId: mainAcc.id,
      });
    }
  });
  return res.json({ connected: allCalendars.length > 0, calendars: allCalendars });
}

async function fetchAllGoogleEvents(
  url: URL,
  accessToken: string
): Promise<{ items: GoogleCalendarEvent[]; failedStatus?: number }> {
  const allItems: GoogleCalendarEvent[] = [];
  let failedStatus: number | undefined;

  await forEachPage(async (pageToken) => {
    const fetchUrl = new URL(url.toString());
    if (pageToken) fetchUrl.searchParams.set("pageToken", pageToken);

    const r = await fetch(fetchUrl.toString(), { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) {
      failedStatus = r.status;
      return undefined;
    }
    const data: GoogleEventsListResponse = await r.json();
    allItems.push(...(data.items || []));
    return data.nextPageToken;
  });

  return failedStatus === undefined ? { items: allItems } : { items: allItems, failedStatus };
}

interface ImportRowsResult {
  rows: object[];
  skipped: number;
}

function buildImportRows(
  allItems: GoogleCalendarEvent[],
  isBirthdayVirtual: boolean,
  userId: string,
  accountId: string,
  category: string | null
): ImportRowsResult {
  let skipped = 0;
  const rows = [];
  for (const ev of allItems) {
    if (ev.status === "cancelled" || !ev.start || !ev.end) {
      skipped++;
      continue;
    }

    const isBirthdayEvent = ev.eventType === "birthday";
    if (isBirthdayVirtual !== isBirthdayEvent) {
      skipped++;
      continue;
    }

    rows.push({
      user_id: userId,
      calendar_id: accountId,
      title: ev.summary || "(bez tytułu)",
      description: ev.description || "",
      start_time: toSupabaseTime(ev.start),
      end_time: toSupabaseTime(ev.end, true),
      // Spotkanie online: w „miejscu” nazwa dostawcy, adres zostaje w opisie (lib/meetingLinks.ts).
      place: meetingPlace(ev.location, findMeetingLinks(ev.location, ev.description)),
      repeat: "none",
      google_event_id: ev.id,
      category,
    });
  }
  return { rows, skipped };
}

async function upsertEventBatches(
  sb: ReturnType<typeof userSupabase>,
  rows: object[]
): Promise<{ imported: number; skipped: number }> {
  let imported = 0;
  let skipped = 0;
  const BATCH_SIZE = 500;
  await mapPool(chunk(rows, BATCH_SIZE), 3, async (batch) => {
    const { error } = await sb.from("events").upsert(batch, {
      onConflict: "calendar_id,google_event_id",
    });
    if (error) {
      console.error("[gcal import] Zapis wydarzeń nie powiódł się:", error.message);
      skipped += batch.length;
    } else {
      imported += batch.length;
    }
  });
  return { imported, skipped };
}

async function handleImport(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const { calendarId, accountId } = req.body ?? {};
  if (typeof calendarId !== "string" || typeof accountId !== "string" || !calendarId || !accountId) {
    return res.status(400).json({ error: "Brak wymaganych parametrów." });
  }

  const { data: ownedCalendar } = await userSupabase(auth.token)
    .from("connected_calendars")
    .select("id, availability_only")
    .eq("id", accountId)
    .eq("user_id", auth.user.id)
    .maybeSingle<{ id: string; availability_only: boolean | null }>();
  // Kalendarz niedostępności jest jednokierunkowy – import zostawiłby w aplikacji wydarzenia,
  // których synchronizacja już nigdy nie odświeży.
  if (ownedCalendar?.availability_only) {
    return res.status(400).json({ error: "To kalendarz niedostępności – wydarzenia z niego nie są importowane." });
  }

  const accessToken = await getValidGoogleToken(auth, accountId);
  if (!accessToken) return res.status(400).json({ error: "Brak połączenia z Kalendarzem Google." });

  const timeMin = new Date();
  timeMin.setMonth(timeMin.getMonth() - 1);
  const timeMax = new Date();
  timeMax.setFullYear(timeMax.getFullYear() + 1);

  const isBirthdayVirtual = calendarId === "google_birthdays";
  const targetCalendarId = isBirthdayVirtual ? "primary" : calendarId;

  const url = new URL(buildGoogleEventsUrl(targetCalendarId));
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("maxResults", "2500");
  url.searchParams.set("timeMin", timeMin.toISOString());
  url.searchParams.set("timeMax", timeMax.toISOString());

  if (isBirthdayVirtual) {
    url.searchParams.set("eventTypes", "birthday");
  } else {
    url.searchParams.set("eventTypes", "default");
  }

  const { items: allItems, failedStatus } = await fetchAllGoogleEvents(url, accessToken);
  if (failedStatus) return res.status(failedStatus).json({ error: "Nie udało się pobrać danych z Google." });

  const sb = userSupabase(auth.token);
  // Kategoria kalendarza – nowe wydarzenia dostają ją od razu (konto sprawdzone wyżej przez token).
  const { data: calendarRow } = await sb
    .from("connected_calendars")
    .select("category")
    .eq("id", accountId)
    .eq("user_id", auth.user.id)
    .maybeSingle<{ category: string | null }>();
  const { rows, skipped: skippedRows } = buildImportRows(
    allItems,
    isBirthdayVirtual,
    auth.user.id,
    accountId,
    calendarRow?.category ?? null
  );
  const { imported, skipped: skippedUpserts } = await upsertEventBatches(sb, rows);

  return res.json({ imported, skipped: skippedRows + skippedUpserts });
}

async function handleDisconnect(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const { accountId, email, subCalendarId } = req.query;
  const sb = userSupabase(auth.token);

  if (subCalendarId) {
    const { data: cal } = await sb
      .from("connected_calendars")
      .select("id")
      .eq("id", subCalendarId as string)
      .eq("user_id", auth.user.id)
      .single();

    if (cal) {
      await sb.from("events").delete().eq("calendar_id", cal.id);
      await sb.from("connected_calendars").delete().eq("id", cal.id);
    }
  } else if (email) {
    const { data: cals } = await sb
      .from("connected_calendars")
      .select("id")
      .eq("account_email", email as string)
      .eq("user_id", auth.user.id);

    if (cals && cals.length > 0) {
      const ids = cals.map((c) => c.id);
      await sb.from("events").delete().in("calendar_id", ids);
      await sb.from("connected_calendars").delete().in("id", ids);
    }
  } else if (accountId) {
    const { data: owned } = await sb
      .from("connected_calendars")
      .select("id")
      .eq("id", accountId as string)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (owned) {
      await sb.from("events").delete().eq("calendar_id", owned.id);
      await sb.from("connected_calendars").delete().eq("id", owned.id);
    }
  } else {
    await sb.from("connected_calendars").delete().eq("provider", "google").eq("user_id", auth.user.id);
  }
  return res.json({ ok: true });
}

/** Akcje endpointu: każda ma jedną dozwoloną metodę HTTP. */
const ACTIONS: Readonly<
  Record<string, { method: string; run: (req: NextApiRequest, res: NextApiResponse, auth: AuthContext) => unknown }>
> = {
  "auth-url": { method: "GET", run: (_req, res) => handleAuthUrl(res) },
  "list-calendars": { method: "GET", run: handleListCalendars },
  import: { method: "POST", run: handleImport },
  export: { method: "POST", run: handleExport },
  disconnect: { method: "DELETE", run: handleDisconnect },
  "delete-remote": { method: "POST", run: handleDeleteRemote },
  "sync-occurrence": { method: "POST", run: handleSyncOccurrence },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const auth = await getUserFromBearer(req);
    if (!auth) return res.status(401).json({ error: "Brak autoryzacji." });
    if (!(await enforceRateLimit(res, "calendarApi", auth.user.id))) return;

    const action = typeof req.query.action === "string" ? ACTIONS[req.query.action] : undefined;
    if (!action || action.method !== req.method) return res.status(404).json({ error: "Nieznana akcja." });
    return await action.run(req, res, auth);
  } catch (error) {
    console.error("[google-calendar] Nieoczekiwany błąd:", error);
    return res.status(500).json({ error: "Wystąpił nieoczekiwany błąd" });
  }
}

async function handleExport(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const { eventIds, accountId, connectedCalendarId } = req.body ?? {};
  let { calendarId } = req.body ?? {};
  if (eventIds !== undefined && (!Array.isArray(eventIds) || eventIds.some((id) => typeof id !== "string"))) {
    return res.status(400).json({ error: "Pole eventIds musi być listą identyfikatorów." });
  }

  const sb = userSupabase(auth.token);
  const target = connectedCalendarId
    ? await resolveExportTarget(sb, auth.user.id, "google", connectedCalendarId)
    : null;
  if (connectedCalendarId && !target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
  if (target) calendarId = target.calendarId;
  if (typeof calendarId !== "string" || !calendarId)
    return res.status(400).json({ error: "Brak identyfikatora kalendarza." });

  const accessToken = await getValidGoogleToken(auth, target ? target.rowId : accountId);
  if (!accessToken) return res.status(400).json({ error: "Brak połączenia z Kalendarzem Google." });

  let query = sb.from("events").select(cols("events")).eq("user_id", auth.user.id);
  if (eventIds?.length) query = query.in("id", eventIds);
  else {
    const past30 = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const future = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
    query = query.gte("start_time", past30).lte("start_time", future);
  }

  const { data: events, error: fetchErr } = await query;
  if (fetchErr) return res.status(500).json({ error: "Nie udało się pobrać wydarzeń z aplikacji." });
  if (!events?.length) return res.json({ exported: 0, skipped: 0, message: "Brak wydarzeń w wybranym zakresie." });

  const exportOne = async (ev: (typeof events)[number]): Promise<boolean> => {
    if (target && !canAttachToTarget(ev, target)) return false;
    const body = {
      summary: ev.title,
      description: ev.description || "",
      location: ev.place || "",
      start: { dateTime: warsawNaiveToRFC3339(ev.start_time), timeZone: "Europe/Warsaw" },
      end: { dateTime: warsawNaiveToRFC3339(ev.end_time), timeZone: "Europe/Warsaw" },
    };
    const method = ev.google_event_id ? "PUT" : "POST";
    const endpoint = buildGoogleEventsUrl(calendarId, ev.google_event_id ?? undefined);

    const r = await fetch(endpoint, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) return false;
    const created = await r.json();
    await sb
      .from("events")
      .update(target ? { google_event_id: created.id, calendar_id: target.rowId } : { google_event_id: created.id })
      .eq("id", ev.id);
    return true;
  };

  const EXPORT_CONCURRENCY = 5;
  let exported = 0,
    skipped = 0;
  const results = await mapPool(events, EXPORT_CONCURRENCY, (ev) => exportOne(ev).catch(() => false));
  results.forEach((ok) => (ok ? exported++ : skipped++));
  return res.json({ exported, skipped });
}

/**
 * Usunięcie w Kalendarzu Google wydarzenia powiązanego z wpisem w aplikacji
 * (przed usunięciem wpisu). Brak wydarzenia u Google (404/410) = sukces.
 */
async function handleDeleteRemote(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const { eventId } = req.body ?? {};
  if (typeof eventId !== "string" || !eventId)
    return res.status(400).json({ error: "Brak identyfikatora wydarzenia." });

  const sb = userSupabase(auth.token);
  const { data: ev } = await sb
    .from("events")
    .select("id, google_event_id, calendar_id")
    .eq("id", eventId)
    .eq("user_id", auth.user.id)
    .maybeSingle<{ id: string; google_event_id: string | null; calendar_id: string | null }>();
  if (!ev) return res.status(404).json({ error: "Nie znaleziono wydarzenia." });
  if (!ev.google_event_id || !ev.calendar_id) return res.json({ deleted: false, linked: false });

  const target = await resolveExportTarget(sb, auth.user.id, "google", ev.calendar_id);
  if (!target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
  const accessToken = await getValidGoogleToken(auth, target.rowId);
  if (!accessToken) return res.status(400).json({ error: "Brak połączenia z Kalendarzem Google." });

  const r = await fetch(buildGoogleEventsUrl(target.calendarId, ev.google_event_id), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok && r.status !== 404 && r.status !== 410) {
    return res.status(502).json({ error: "Kalendarz Google odrzucił usunięcie wydarzenia." });
  }
  return res.json({ deleted: true, linked: true });
}

/**
 * Wyjątek jednego terminu serii w Kalendarzu Google. Google trzyma wystąpienia serii jako osobne
 * zasoby (instances) z własnym id – zmieniamy to jedno wystąpienie, reguła serii zostaje nietknięta.
 * `canceled` → status "cancelled" (Google nie usuwa wystąpienia, tylko je odwołuje).
 */
async function handleSyncOccurrence(req: NextApiRequest, res: NextApiResponse, auth: AuthContext) {
  const { eventId, occurrenceDate, startTime, endTime, canceled } = req.body ?? {};
  if (typeof eventId !== "string" || !eventId)
    return res.status(400).json({ error: "Brak identyfikatora wydarzenia." });
  if (typeof occurrenceDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    return res.status(400).json({ error: "Brak dnia wystąpienia." });
  }

  const sb = userSupabase(auth.token);
  const { data: ev } = await sb
    .from("events")
    .select("id, google_event_id, calendar_id")
    .eq("id", eventId)
    .eq("user_id", auth.user.id)
    .maybeSingle<{ id: string; google_event_id: string | null; calendar_id: string | null }>();
  if (!ev) return res.status(404).json({ error: "Nie znaleziono wydarzenia." });
  if (!ev.google_event_id || !ev.calendar_id) return res.json({ synced: false, linked: false });

  const target = await resolveExportTarget(sb, auth.user.id, "google", ev.calendar_id);
  if (!target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
  const accessToken = await getValidGoogleToken(auth, target.rowId);
  if (!accessToken) return res.status(400).json({ error: "Brak połączenia z Kalendarzem Google." });

  // Wystąpienie z dnia siatki reguły – szukamy po oknie jednej doby tego dnia.
  const instancesUrl = new URL(`${buildGoogleEventsUrl(target.calendarId, ev.google_event_id)}/instances`);
  instancesUrl.searchParams.set("timeMin", warsawNaiveToRFC3339(`${occurrenceDate}T00:00:00`));
  instancesUrl.searchParams.set("timeMax", warsawNaiveToRFC3339(`${occurrenceDate}T23:59:59`));
  instancesUrl.searchParams.set("maxResults", "5");
  const listed = await fetch(instancesUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!listed.ok) return res.status(502).json({ error: "Kalendarz Google nie zwrócił wystąpień serii." });
  const instances = (await listed.json()) as GoogleEventsListResponse;
  const instance = instances.items?.[0];
  if (!instance?.id) return res.json({ synced: false, linked: true });

  const body = canceled
    ? { status: "cancelled" }
    : {
        start: { dateTime: warsawNaiveToRFC3339(String(startTime)), timeZone: "Europe/Warsaw" },
        end: { dateTime: warsawNaiveToRFC3339(String(endTime)), timeZone: "Europe/Warsaw" },
      };
  const patched = await fetch(buildGoogleEventsUrl(target.calendarId, instance.id), {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!patched.ok) return res.status(502).json({ error: "Kalendarz Google odrzucił zmianę terminu." });
  return res.json({ synced: true, linked: true });
}
