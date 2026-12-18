// pages/api/finance/eur-rate.ts
//
// GET /api/finance/eur-rate?dates=2026-12-14,2026-12-15 → kursy średnie EUR/PLN (NBP, tabela A) na te dni.
// Przeglądarka nie odpytuje NBP sama: zapytanie idzie przez serwer, który trzyma wyniki w pamięci
// (lib/server/nbp.ts) i ma limit zapytań. Dzień wolny dostaje kurs z ostatniej wcześniejszej tabeli,
// a jego data wraca w polu „effectiveDate”.

import type { NextApiRequest, NextApiResponse } from "next";
import { allowMethods, requireUser } from "@/lib/server/apiGuards";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getEurRate, type EurRate } from "@/lib/server/nbp";
import { getAppDate } from "@/lib/dateUtils";
import { mapPool } from "@/shared/asyncPool";

/** Ile dat wolno podać w jednym żądaniu (wyciąg miesięczny ma najwyżej 31 różnych dni). */
const MAX_DATES = 40;

export interface EurRateResponse {
  rates: Record<string, EurRate>;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (!allowMethods(req, res, ["GET"])) return;
  const auth = await requireUser(req, res);
  if (!auth) return;
  if (!(await enforceRateLimit(res, "eurRate", auth.user.id, "Zbyt wiele zapytań o kurs. Spróbuj za chwilę."))) return;

  const raw = typeof req.query.dates === "string" ? req.query.dates : "";
  const dates = [
    ...new Set(
      raw
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean)
    ),
  ];
  if (dates.length === 0 || dates.length > MAX_DATES) {
    res.status(400).json({ error: `Pole „dates”: od 1 do ${MAX_DATES} dat w formacie yyyy-MM-dd.` });
    return;
  }

  try {
    const today = getAppDate();
    const rates: Record<string, EurRate> = {};
    await mapPool(dates, 4, async (date) => {
      rates[date] = await getEurRate(date, today);
    });
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.status(200).json({ rates } satisfies EurRateResponse);
  } catch (err) {
    console.error("[finance/eur-rate]", err instanceof Error ? err.message : "nieznany błąd");
    res.status(502).json({ error: "Nie udało się pobrać kursu EUR z NBP." });
  }
}
