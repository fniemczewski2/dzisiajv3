// pages/api/outlook-calendar/index.ts

import { publicEnv, serverEnv } from "@/config/env";
import { NextApiRequest, NextApiResponse } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { findMeetingLinks, meetingPlace } from "@/lib/meetingLinks";
import { randomBytes } from "node:crypto";
import { encryptToken, decryptToken } from "@/lib/server/tokenCrypto";
import { User, SupabaseClient } from "@supabase/supabase-js";
import { ConnectedCalendarRow } from "@/types/connectedCalendars";
import { OutlookEventsResponse, OutlookCalendarsResponse } from "@/types/outlookCalendar";
import { refreshOutlookToken } from "@/lib/server/oauthTokens";
import { outlookToSupabaseTime, warsawNaiveToRFC3339 } from "@/lib/server/calendarTime";
import { mapPool, forEachPage } from "@/shared/asyncPool";
import { resolveExportTarget, canAttachToTarget, type ExportTarget } from "@/lib/server/exportTarget";
import { cols } from "@/lib/db/columns";
import { enforceRateLimit } from "@/lib/server/rateLimit";
async function ensureFreshOutlookToken(supabase: SupabaseClient, mainAcc: ConnectedCalendarRow): Promise<string> {
  let accessToken = decryptToken(mainAcc.access_token);
  const storedRefreshToken = decryptToken(mainAcc.refresh_token);
  const isExpired = new Date(mainAcc.expires_at ?? 0).getTime() < Date.now() + 60000;

  if (isExpired && storedRefreshToken) {
    const tokenData = await refreshOutlookToken(storedRefreshToken);
    if (tokenData?.access_token) {
      accessToken = tokenData.access_token;
      await supabase
        .from("connected_calendars")
        .update({
          access_token: encryptToken(accessToken),
          refresh_token: encryptToken(tokenData.refresh_token || storedRefreshToken),
          expires_at: new Date(Date.now() + (tokenData.expires_in ?? 3600) * 1000).toISOString(),
        })
        .eq("id", mainAcc.id);
    }
  }
  return accessToken;
}

function handleAuthUrl(req: NextApiRequest, res: NextApiResponse) {
  const credentials = serverEnv.outlook.get();
  if (!credentials)
    return res.status(500).json({ error: "Brak konfiguracji OUTLOOK_CLIENT_ID / OUTLOOK_CLIENT_SECRET." });
  const nonce = randomBytes(24).toString("base64url");
  res.setHeader("Set-Cookie", `outlook_oauth_state=${nonce}; HttpOnly; Secure; SameSite=Lax; Max-Age=600; Path=/`);

  const params = new URLSearchParams({
    client_id: credentials.clientId,
    response_type: "code",
    redirect_uri: `${publicEnv.appUrl}/api/outlook-calendar/callback`,
    // Zapis wydarzeń (eksport) wymaga Calendars.ReadWrite; sam odczyt daje 403 przy POST/PATCH w Graph.
    scope: "offline_access Calendars.ReadWrite User.Read",
    state: nonce,
    prompt: "select_account",
  });

  return res
    .status(200)
    .json({ url: `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}` });
}

async function handleListCalendars(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  try {
    const { data: mainAcc, error: dbError } = await supabase
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("google_calendar_id", "@account_connection")
      .maybeSingle<ConnectedCalendarRow>();

    if (dbError || !mainAcc) return res.status(404).json({ error: "Brak połączonego konta Outlook." });

    const accessToken = await ensureFreshOutlookToken(supabase, mainAcc);

    const response = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      return res.status(500).json({ error: "Wystąpił błąd Microsoft" });
    }
    const data: OutlookCalendarsResponse = await response.json();

    const calendars = (data.value || []).map((cal) => ({
      id: cal.id,
      summary: cal.name,
      primary: cal.isDefaultCalendar,
      primaryAccountId: mainAcc.id,
    }));

    return res.status(200).json({ calendars });
  } catch {
    return res.status(500).json({ error: "Błąd pobierania listy kalendarzy" });
  }
}

function buildOutlookEventRows(
  events: OutlookEventsResponse["value"],
  userId: string,
  accountId: string,
  category: string | null
): object[] {
  const rows = [];
  for (const ev of events || []) {
    if (ev.isCancelled) continue;

    // Graph zwraca czas w UTC (nagłówek Prefer: outlook.timezone="UTC"), a wydarzenia
    // trzymamy jako czas ścienny w Polsce. Wcześniej zapisywaliśmy UTC wprost, więc
    // wydarzenia z pierwszego importu Outlooka były o 1–2 h za wcześnie (synchronizacja
    // w sync-calendars przeliczała już poprawnie).
    const startTime = outlookToSupabaseTime(ev.start.dateTime);
    const endTime = outlookToSupabaseTime(ev.end.dateTime);

    rows.push({
      user_id: userId,
      calendar_id: accountId,
      title: ev.subject || "(bez tytułu)",
      description: ev.bodyPreview || "",
      start_time: startTime,
      end_time: endTime,
      place: meetingPlace(ev.location?.displayName, findMeetingLinks(ev.location?.displayName, ev.bodyPreview)),
      repeat: "none",
      google_event_id: ev.id,
      category,
    });
  }
  return rows;
}

async function handleImport(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  if (req.method !== "POST") return res.status(405).json({ error: "Metoda niedozwolona." });

  try {
    const { calendarId, accountId } = (req.body ?? {}) as { calendarId?: unknown; accountId?: unknown };
    if (typeof calendarId !== "string" || typeof accountId !== "string" || !calendarId || !accountId) {
      return res.status(400).json({ error: "Brak wymaganych parametrów" });
    }

    const { data: ownedCalendar } = await supabase
      .from("connected_calendars")
      .select("id, category, availability_only")
      .eq("id", accountId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; category: string | null; availability_only: boolean | null }>();
    if (!ownedCalendar) return res.status(404).json({ error: "Nie znaleziono kalendarza" });
    // Kalendarz niedostępności jest jednokierunkowy – import zostawiłby w aplikacji wydarzenia,
    // których synchronizacja już nigdy nie odświeży.
    if (ownedCalendar.availability_only) {
      return res.status(400).json({ error: "To kalendarz niedostępności – wydarzenia z niego nie są importowane." });
    }

    const { data: mainAcc } = await supabase
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("google_calendar_id", "@account_connection")
      .maybeSingle<ConnectedCalendarRow>();

    if (!mainAcc) return res.status(500).json({ error: "Brak podłączonego konta Microsoft" });

    const accessToken = decryptToken(mainAcc.access_token);
    const timeMin = new Date();
    timeMin.setMonth(timeMin.getMonth() - 1);
    const timeMax = new Date();
    timeMax.setFullYear(timeMax.getFullYear() + 1);

    const firstUrl = `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/calendarView?startDateTime=${timeMin.toISOString()}&endDateTime=${timeMax.toISOString()}&$top=100`;
    let imported = 0;

    // Kolejne strony Microsoft Graph (kursor = @odata.nextLink); błąd strony kończy import.
    await forEachPage(async (nextLink) => {
      const msRes: Response = await fetch(nextLink ?? firstUrl, {
        headers: { Authorization: `Bearer ${accessToken}`, Prefer: 'outlook.timezone="UTC"' },
      });

      if (!msRes.ok) return undefined;
      const data: OutlookEventsResponse = await msRes.json();
      const rows = buildOutlookEventRows(data.value, user.id, accountId, ownedCalendar.category ?? null);

      if (rows.length > 0) {
        const { error: upsertError } = await supabase
          .from("events")
          .upsert(rows, { onConflict: "calendar_id,google_event_id" });
        if (upsertError) {
          console.error("[outlook import] Zapis wydarzeń nie powiódł się:", upsertError.message);
        } else {
          imported += rows.length;
        }
      }

      return data["@odata.nextLink"];
    });

    return res.status(200).json({ success: true, imported });
  } catch {
    return res.status(500).json({ error: "Błąd pobierania wydarzeń z kalendarza Outlook" });
  }
}

async function handleDisconnect(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  try {
    const { subCalendarId, email } = req.query;
    if (subCalendarId) {
      await supabase.from("connected_calendars").delete().eq("id", subCalendarId).eq("user_id", user.id);
    } else if (email) {
      await supabase
        .from("connected_calendars")
        .delete()
        .eq("account_email", email)
        .eq("provider", "outlook")
        .eq("user_id", user.id);
    }
    return res.status(200).json({ success: true });
  } catch {
    return res.status(500).json({ error: "Błąd odłączenia kalendarza Outlook" });
  }
}

interface ExportableEvent {
  id: string;
  repeat?: string | null;
  calendar_id?: string | null;
  title: string;
  description: string | null;
  place: string | null;
  start_time: string;
  end_time: string;
  google_event_id: string | null;
}

async function graphErrorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown } };
    return typeof body.error?.code === "string" ? body.error.code : "brak_kodu";
  } catch {
    return "brak_tresci";
  }
}

async function exportEventsToOutlook(
  supabase: SupabaseClient,
  events: ExportableEvent[],
  accessToken: string,
  calendarId: string,
  target: ExportTarget | null
): Promise<{ exported: number; skipped: number }> {
  let exported = 0;
  let skipped = 0;

  await mapPool(events, 5, async (ev) => {
    if (target && !canAttachToTarget(ev, target)) {
      skipped++;
      return;
    }
    const body = {
      subject: ev.title,
      body: { contentType: "text", content: ev.description || "" },
      location: { displayName: ev.place || "" },
      start: { dateTime: warsawNaiveToRFC3339(ev.start_time), timeZone: "Europe/Warsaw" },
      end: { dateTime: warsawNaiveToRFC3339(ev.end_time), timeZone: "Europe/Warsaw" },
    };
    const method = ev.google_event_id ? "PATCH" : "POST";
    const endpoint = ev.google_event_id
      ? `https://graph.microsoft.com/v1.0/me/events/${ev.google_event_id}`
      : `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/events`;

    const r = await fetch(endpoint, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (r.ok) {
      const created = await r.json();
      await supabase
        .from("events")
        .update(target ? { google_event_id: created.id, calendar_id: target.rowId } : { google_event_id: created.id })
        .eq("id", ev.id);
      exported++;
    } else {
      // Treść odpowiedzi Graph nie trafia do logu (może zawierać dane wydarzenia): tylko status i kod błędu.
      console.error(`[outlook export] ${method} → ${r.status} ${await graphErrorCode(r)}`);
      skipped++;
    }
  });
  return { exported, skipped };
}

async function handleExport(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  if (req.method !== "POST") return res.status(405).json({ error: "Metoda niedozwolona." });

  try {
    const { eventIds, connectedCalendarId } = req.body ?? {};
    let { calendarId } = req.body ?? {};

    const target = connectedCalendarId
      ? await resolveExportTarget(supabase, user.id, "outlook", connectedCalendarId)
      : null;
    if (connectedCalendarId && !target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
    if (target) calendarId = target.calendarId;
    if (!calendarId) return res.status(400).json({ error: "Brak identyfikatora kalendarza." });
    let mainQuery = supabase
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("google_calendar_id", "@account_connection");
    if (target) mainQuery = mainQuery.eq("account_email", target.accountEmail);
    const { data: mainAcc } = await mainQuery.limit(1).maybeSingle<ConnectedCalendarRow>();

    if (!mainAcc) return res.status(400).json({ error: "Brak podłączonego konta Microsoft" });

    const accessToken = await ensureFreshOutlookToken(supabase, mainAcc);

    let query = supabase.from("events").select(cols("events")).eq("user_id", user.id);
    if (eventIds?.length) {
      query = query.in("id", eventIds);
    } else {
      const past30 = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
      const future = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
      query = query.gte("start_time", past30).lte("start_time", future);
    }

    const { data: events, error: fetchErr } = await query;
    if (fetchErr) return res.status(500).json({ error: "Nie udało się pobrać wydarzeń z aplikacji." });
    if (!events?.length) return res.json({ exported: 0, skipped: 0, message: "Brak wydarzeń w wybranym zakresie." });

    const { exported, skipped } = await exportEventsToOutlook(
      supabase,
      events as ExportableEvent[],
      accessToken,
      calendarId,
      target
    );
    return res.json({ exported, skipped });
  } catch {
    return res.status(500).json({ error: "Błąd eksportu do kalendarza Outlook" });
  }
}

/**
 * Usunięcie w Outlooku wydarzenia powiązanego z wpisem w aplikacji (przed
 * usunięciem wpisu). Brak wydarzenia w Microsoft Graph (404) = sukces.
 */
async function handleDeleteRemote(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  if (req.method !== "POST") return res.status(405).json({ error: "Metoda niedozwolona." });
  try {
    const { eventId } = req.body ?? {};
    if (typeof eventId !== "string" || !eventId)
      return res.status(400).json({ error: "Brak identyfikatora wydarzenia." });

    const { data: ev } = await supabase
      .from("events")
      .select("id, google_event_id, calendar_id")
      .eq("id", eventId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; google_event_id: string | null; calendar_id: string | null }>();
    if (!ev) return res.status(404).json({ error: "Nie znaleziono wydarzenia." });
    if (!ev.google_event_id || !ev.calendar_id) return res.json({ deleted: false, linked: false });

    const target = await resolveExportTarget(supabase, user.id, "outlook", ev.calendar_id);
    if (!target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
    const { data: mainAcc } = await supabase
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("google_calendar_id", "@account_connection")
      .eq("account_email", target.accountEmail)
      .limit(1)
      .maybeSingle<ConnectedCalendarRow>();
    if (!mainAcc) return res.status(400).json({ error: "Brak podłączonego konta Microsoft" });

    const accessToken = await ensureFreshOutlookToken(supabase, mainAcc);
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(ev.google_event_id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!r.ok && r.status !== 404) {
      return res.status(502).json({ error: "Outlook odrzucił usunięcie wydarzenia." });
    }
    return res.json({ deleted: true, linked: true });
  } catch {
    return res.status(500).json({ error: "Błąd usuwania wydarzenia w kalendarzu Outlook" });
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const supabase = createServerSupabase(req, res);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return res.status(401).json({ error: "Nieautoryzowany dostęp" });
  }
  if (!(await enforceRateLimit(res, "calendarApi", user.id))) return;

  const { action } = req.query;

  if (action === "auth-url") {
    return handleAuthUrl(req, res);
  }

  if (action === "list-calendars") return handleListCalendars(req, res, supabase, user);
  if (action === "import") return handleImport(req, res, supabase, user);
  if (action === "export") return handleExport(req, res, supabase, user);
  if (action === "disconnect") return handleDisconnect(req, res, supabase, user);
  if (action === "delete-remote") return handleDeleteRemote(req, res, supabase, user);
  if (action === "sync-occurrence") return handleSyncOccurrence(req, res, supabase, user);

  return res.status(404).json({ error: "Nieznana akcja." });
}

/**
 * Wyjątek jednego terminu serii w kalendarzu Outlook. Graph wystawia wystąpienia serii pod
 * /events/{id}/instances – zmieniamy to jedno wystąpienie (albo je usuwamy przy odwołaniu terminu),
 * reguła serii zostaje nietknięta.
 */
async function handleSyncOccurrence(req: NextApiRequest, res: NextApiResponse, supabase: SupabaseClient, user: User) {
  if (req.method !== "POST") return res.status(405).json({ error: "Metoda niedozwolona." });
  try {
    const { eventId, occurrenceDate, startTime, endTime, canceled } = req.body ?? {};
    if (typeof eventId !== "string" || !eventId)
      return res.status(400).json({ error: "Brak identyfikatora wydarzenia." });
    if (typeof occurrenceDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
      return res.status(400).json({ error: "Brak dnia wystąpienia." });
    }

    const { data: ev } = await supabase
      .from("events")
      .select("id, google_event_id, calendar_id")
      .eq("id", eventId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; google_event_id: string | null; calendar_id: string | null }>();
    if (!ev) return res.status(404).json({ error: "Nie znaleziono wydarzenia." });
    if (!ev.google_event_id || !ev.calendar_id) return res.json({ synced: false, linked: false });

    const target = await resolveExportTarget(supabase, user.id, "outlook", ev.calendar_id);
    if (!target) return res.status(404).json({ error: "Nie znaleziono kalendarza." });
    const { data: mainAcc } = await supabase
      .from("connected_calendars")
      .select(cols("connected_calendars"))
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("google_calendar_id", "@account_connection")
      .eq("account_email", target.accountEmail)
      .limit(1)
      .maybeSingle<ConnectedCalendarRow>();
    if (!mainAcc) return res.status(400).json({ error: "Brak podłączonego konta Microsoft" });

    const accessToken = await ensureFreshOutlookToken(supabase, mainAcc);
    const dayStart = encodeURIComponent(`${occurrenceDate}T00:00:00`);
    const dayEnd = encodeURIComponent(`${occurrenceDate}T23:59:59`);
    const instancesUrl =
      `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(ev.google_event_id)}/instances` +
      `?startDateTime=${dayStart}&endDateTime=${dayEnd}`;
    const listed = await fetch(instancesUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!listed.ok) return res.status(502).json({ error: "Outlook nie zwrócił wystąpień serii." });
    const instances = (await listed.json()) as { value?: Array<{ id?: string }> };
    const instanceId = instances.value?.[0]?.id;
    if (!instanceId) return res.json({ synced: false, linked: true });

    const instanceUrl = `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(instanceId)}`;
    const r = canceled
      ? await fetch(instanceUrl, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } })
      : await fetch(instanceUrl, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            start: { dateTime: warsawNaiveToRFC3339(String(startTime)), timeZone: "Europe/Warsaw" },
            end: { dateTime: warsawNaiveToRFC3339(String(endTime)), timeZone: "Europe/Warsaw" },
          }),
        });
    if (!r.ok && !(canceled && r.status === 404)) {
      return res.status(502).json({ error: "Outlook odrzucił zmianę terminu." });
    }
    return res.json({ synced: true, linked: true });
  } catch {
    return res.status(500).json({ error: "Błąd zmiany terminu w kalendarzu Outlook" });
  }
}
