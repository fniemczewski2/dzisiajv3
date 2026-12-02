// pages/api/nutrition/purge.ts
//
// Retencja dziennika posiłków: usuwa wpisy starsze niż MEAL_RETENTION_MONTHS (polityka prywatności
// i docs/DPIA-posilki.md deklarują 24 miesiące). Uruchamiane z crona (cron-job.org), raz dziennie.
//
// Pozycje posiłków znikają kaskadowo razem z posiłkiem (klucz obcy on delete cascade),
// więc usuwamy tylko wiersze z `meals`.

import type { NextApiRequest, NextApiResponse } from "next";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { verifyCronRequest } from "@/lib/server/cronAuth";
import { MEAL_RETENTION_MONTHS } from "@/config/constants";

/** Dzień graniczny „yyyy-MM-dd”: wszystko starsze jest kasowane. */
export function retentionCutoff(now: Date = new Date(), months: number = MEAL_RETENTION_MONTHS): string {
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, now.getUTCDate()));
  return cutoff.toISOString().slice(0, 10);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!verifyCronRequest(req)) return res.status(401).json({ error: "Brak autoryzacji." });

  try {
    const cutoff = retentionCutoff();
    const { data, error } = await supabaseAdmin().from("meals").delete().lt("date", cutoff).select("id");
    if (error) throw error;
    return res.json({ deleted: data?.length ?? 0, cutoff });
  } catch (err) {
    console.error("[nutrition/purge]", err instanceof Error ? err.message : "nieznany błąd");
    return res.status(500).json({ error: "Nie udało się wyczyścić dziennika posiłków." });
  }
}
