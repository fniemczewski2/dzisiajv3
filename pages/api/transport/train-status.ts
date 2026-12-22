// pages/api/transport/train-status.ts
//
// Status pociągu dla zalogowanego użytkownika. Całą rozmowę z PKP PLK prowadzi lib/server/trainStatus.ts,
// wspólny z cronem powiadomień (/api/transport/notify-trains).

import type { NextApiRequest, NextApiResponse } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { fetchTrainStatus } from "@/lib/server/trainStatus";
import type { TrainStatusResponse } from "@/types/pkpplk";

type ApiError = { error: string };

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export const config = { maxDuration: 90 };

export default async function handler(req: NextApiRequest, res: NextApiResponse<TrainStatusResponse | ApiError>) {
  if (req.method !== "GET") return res.status(405).json({ error: "Metoda niedozwolona." });

  const supabase = createServerSupabase(req, res);
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return res.status(401).json({ error: "Brak autoryzacji." });
  if (!(await enforceRateLimit(res, "trainStatus", user.id))) return;

  const trainNumber = first(req.query.trainNumber);
  const from = first(req.query.from);
  const to = first(req.query.to);
  if (!trainNumber || !from || !to) {
    return res.status(400).json({ error: "Wymagane parametry: trainNumber, from, to" });
  }

  const result = await fetchTrainStatus({
    trainNumber,
    from,
    to,
    trainName: first(req.query.trainName),
    date: first(req.query.date),
    departureTime: first(req.query.departureTime),
    debug: req.query.debug === "1",
  });

  if (!result.ok) return res.status(result.httpStatus).json({ error: result.error });
  return res.status(200).json(result.status);
}
