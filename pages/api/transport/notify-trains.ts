// pages/api/transport/notify-trains.ts
//
// Powiadomienia o pociągach bez otwierania aplikacji: cron sprawdza w PKP PLK przejazdy, które
// zaczynają się za ok. 60 i 15 minut, i wysyła peron, opóźnienie albo informację o odwołaniu.
//
// Status pobieramy tym samym klientem, co podgląd w aplikacji (lib/server/trainStatus.ts).
// Powtórkom zapobiega wpis w `notifications` (typ `train_status`, `data.lead`).

import type { NextApiRequest, NextApiResponse } from "next";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { verifyCronRequest } from "@/lib/server/cronAuth";
import { fetchTrainStatus } from "@/lib/server/trainStatus";
import { trainLink } from "@/shared/notificationLinks";
import {
  leadFor,
  minutesOfDay,
  trainNotice,
  MAX_TRAINS_PER_RUN,
  type TrainLead,
  type TrainToCheck,
} from "@/lib/server/trainNotify";

export const config = { maxDuration: 120 };

const warsaw = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Dzisiejsza data i minuta doby w czasie polskim – w tym układzie zapisany jest odjazd. */
function warsawNow(): { date: string; minutes: number } {
  const parts = Object.fromEntries(warsaw.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: minutesOfDay(`${parts.hour}:${parts.minute}`),
  };
}

async function alreadyNotified(trainIds: string[]): Promise<Set<string>> {
  if (trainIds.length === 0) return new Set();
  const { data } = await supabaseAdmin()
    .from("notifications")
    .select("data")
    .eq("type", "train_status")
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  const sent = new Set<string>();
  for (const row of (data ?? []) as { data?: { train_id?: string; lead?: number } }[]) {
    if (row.data?.train_id && row.data?.lead) sent.add(`${row.data.train_id}:${row.data.lead}`);
  }
  return sent;
}

async function notify(train: TrainToCheck, lead: TrainLead): Promise<boolean> {
  const result = await fetchTrainStatus({
    trainNumber: train.train_number,
    from: train.from_station,
    to: train.to_station,
    trainName: train.train_name ?? undefined,
    date: train.date,
    departureTime: train.departure_time,
  });
  if (!result.ok) return false;

  const notice = trainNotice(train, result.status, lead);
  if (!notice) return false;

  const admin = supabaseAdmin();
  await admin.from("notifications").insert({
    user_id: train.user_id,
    type: "train_status",
    title: notice.title,
    message: notice.message,
    data: { train_id: train.id, lead },
  });
  await admin.functions.invoke("send-push", {
    body: {
      userId: train.user_id,
      title: notice.title,
      message: notice.message,
      url: trainLink(train.id),
      data: { type: "train_status", train_id: train.id },
    },
  });
  return true;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!verifyCronRequest(req)) return res.status(401).json({ error: "Brak autoryzacji." });

  try {
    const admin = supabaseAdmin();
    const { date, minutes } = warsawNow();

    const { data: users } = await admin.from("settings").select("user_id").eq("notif_trains", true);
    const allowed = new Set((users ?? []).map((u: { user_id: string }) => u.user_id));
    if (allowed.size === 0) return res.json({ checked: 0, sent: 0 });

    const { data: rows } = await admin
      .from("user_trains")
      .select("id, user_id, train_number, train_name, date, departure_time, from_station, to_station")
      .eq("date", date);

    const due = ((rows ?? []) as TrainToCheck[])
      .filter((train) => allowed.has(train.user_id))
      .map((train) => ({ train, lead: leadFor(train, minutes) }))
      .filter((entry): entry is { train: TrainToCheck; lead: TrainLead } => entry.lead !== null)
      .slice(0, MAX_TRAINS_PER_RUN);

    const sentKeys = await alreadyNotified(due.map((entry) => entry.train.id));
    let sent = 0;
    for (const entry of due) {
      if (sentKeys.has(`${entry.train.id}:${entry.lead}`)) continue;
      // PKP PLK odpytujemy po kolei – równoległe żądania kończą się limitem 429.
      if (await notify(entry.train, entry.lead)) sent += 1;
    }

    return res.json({ checked: due.length, sent });
  } catch (err) {
    console.error("[notify-trains]", err instanceof Error ? err.message : "nieznany błąd");
    return res.status(500).json({ error: "Nie udało się sprawdzić pociągów." });
  }
}
