// pages/api/health/shortcut.ts
//
// POST ze Skrótu iOS (Apple Zdrowie): kroki, tętno, sen, treningi. Uwierzytelnianie tokenem skrótów
// (jak czas pracy i szybkie notatki). Dane o zdrowiu (art. 9 RODO) zapisujemy wyłącznie przy aktualnej
// zgodzie z ustawień; bez niej żądanie jest odrzucane i nic nie trafia do bazy.

import type { NextApiRequest, NextApiResponse } from "next";
import { HEALTH_CONSENT_VERSION } from "@/config/defaults";
import { allowMethods } from "@/lib/server/apiGuards";
import { clientIp, enforceRateLimit } from "@/lib/server/rateLimit";
import { looksLikeShortcutToken } from "@/lib/server/shortcutTokens";
import { extractShortcutToken, resolveShortcutUser } from "@/lib/server/shortcutAuth";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseHealthPayload, type ParsedHealthPayload } from "@/lib/health/shortcutPayload";
import { chunk, mapPool } from "@/shared/asyncPool";

/**
 * Normalizacja payloadu. Zabezpiecza przed zachowaniem Skrótów iOS,
 * które potrafią przesyłać zagnieżdżone listy (np. z akcji "Tekst") jako zwykłe stringi.
 */
function jsonBody(body: unknown): unknown {
  let parsedBody = body;

  // 1. Rozkoduj główne body, jeśli przyszło jako tekst
  if (typeof parsedBody === "string") {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      return parsedBody;
    }
  }

  // 2. Jeśli mamy obiekt, sprawdź tablice, które Skróty mogły wysłać jako tekst w cudzysłowach
  if (parsedBody && typeof parsedBody === "object") {
    const obj = parsedBody as Record<string, unknown>;
    const arrayFields = ["sleepSegments", "heartRateSamples", "workouts"];

    for (const field of arrayFields) {
      if (typeof obj[field] === "string") {
        try {
          // Konwertuje tekst "[{...}]" na rzeczywistą tablicę [{...}]
          obj[field] = JSON.parse(obj[field] as string);
        } catch (e) {
          // Jeśli się nie uda, zostawiamy jak jest – walidator odrzuci to z błędem
        }
      }
    }
  }

  return parsedBody;
}

/**
 * Rejestr tętna z dnia to kilkaset pomiarów – większy limit treści niż domyślny 1 MB.
 * `maxDuration`: pełne wysłanie (dzień, treningi, sen, tętno) bywa dłuższe niż domyślny limit funkcji,
 * a przerwana odpowiedź w Skrótach iOS wygląda jak błąd sieci i automatyzacja ponawia całość.
 */
export const config = { api: { bodyParser: { sizeLimit: "2mb" } }, maxDuration: 60 };

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (!allowMethods(req, res, ["POST"])) return;
  if (!(await enforceRateLimit(res, "healthShortcut", clientIp(req)))) return;

  const token = extractShortcutToken(req);
  if (!looksLikeShortcutToken(token)) {
    res.status(401).json({ error: "Brak autoryzacji (token)." });
    return;
  }
  const parsed = parseHealthPayload(jsonBody(req.body));
  if (!parsed.ok) {
    // Tylko komunikat z nazwą pola – bez wartości (dane o zdrowiu nie trafiają do logów).
    console.warn("[health/shortcut] 400:", parsed.error, `(content-type: ${req.headers["content-type"] ?? "brak"})`);
    res.status(400).json({ error: parsed.error });
    return;
  }

  try {
    await saveHealthData(res, parsed, token);
  } catch (err) {
    // Tylko typ i komunikat – obiekt błędu mógłby nieść fragmenty danych (np. szczegóły naruszonego ograniczenia).
    console.error("[health/shortcut]", err instanceof Error ? `${err.name}: ${err.message}` : "nieznany błąd");
    res.status(500).json({ error: "Usługa chwilowo niedostępna. Spróbuj ponownie później." });
  }
}

type Parsed = Extract<ParsedHealthPayload, { ok: true }>;
type Writer = () => Promise<string | null>;

/** Dzień: jedno wysłanie z tą samą datą zastępuje przesłane pola (np. kroki 300 → 1200), bez sumowania. */
async function writeDaily(admin: SupabaseClient, userId: string, { daily }: Parsed): Promise<string | null> {
  if (Object.keys(daily).length <= 1) return null;
  const { error } = await admin
    .from("health_daily")
    .upsert({ ...daily, user_id: userId, updated_at: new Date().toISOString() }, { onConflict: "user_id,date" });
  if (error) console.error("[health/shortcut] dzień:", error.message);
  return error ? "Nie udało się zapisać danych dnia." : null;
}

async function writeWorkouts(admin: SupabaseClient, userId: string, { workouts }: Parsed): Promise<string | null> {
  if (workouts.length === 0) return null;
  const { error } = await admin.from("health_workouts").upsert(
    workouts.map((w) => ({ ...w, user_id: userId, source: "shortcut" })),
    { onConflict: "user_id,started_at,activity" }
  );
  if (error) console.error("[health/shortcut] treningi:", error.message);
  return error ? "Nie udało się zapisać treningów." : null;
}

/**
 * Sen: odcinki są kluczowane czasem (użytkownik, początek, faza), więc ten sam odcinek wysłany wielokrotnie – także z
 * inną datą – nie tworzy duplikatu. Nowe odcinki zastępują dotychczasowe z tego samego przedziału czasu (Apple Zdrowie
 * potrafi przeklasyfikować fazy). Najpierw zapis, potem usunięcie starych – gdy zapis się nie uda, dane zostają.
 * Podział na sny i dzień snu wyznacza aplikacja z czasu odcinków; pole `date` jest tylko informacją.
 */
async function writeSleep(
  admin: SupabaseClient,
  userId: string,
  { daily, sleepSegments }: Parsed
): Promise<string | null> {
  if (sleepSegments.length === 0) return null;
  const syncedAt = new Date().toISOString();
  const rows = sleepSegments.map((s) => ({ ...s, user_id: userId, date: daily.date, synced_at: syncedAt }));
  const saved = await admin.from("health_sleep_segments").upsert(rows, { onConflict: "user_id,started_at,stage" });
  if (saved.error) {
    console.error("[health/shortcut] sen:", saved.error.message);
    return "Nie udało się zapisać snu.";
  }
  const starts = sleepSegments.map((s) => s.started_at).sort((a, b) => a.localeCompare(b));
  const cleaned = await admin
    .from("health_sleep_segments")
    .delete()
    .eq("user_id", userId)
    .gte("started_at", starts[0])
    .lte("started_at", starts.at(-1))
    .lt("synced_at", syncedAt);
  if (cleaned.error) console.error("[health/shortcut] sen (czyszczenie):", cleaned.error.message);
  return null;
}

const HEART_RATE_BATCH = 500;
/** Ile partii tętna leci równolegle. Więcej nie skraca czasu – ogranicza go pula połączeń bazy. */
const HEART_RATE_CONCURRENCY = 4;

/** Rejestr tętna: pomiar o tym samym czasie zastępuje poprzedni; dane są łączone z wcześniejszymi (nic nie jest usuwane). */
async function writeHeartRate(
  admin: SupabaseClient,
  userId: string,
  { heartRateSamples }: Parsed
): Promise<string | null> {
  const batches = chunk(heartRateSamples, HEART_RATE_BATCH);
  const errors = await mapPool(batches, HEART_RATE_CONCURRENCY, async (batch) => {
    const rows = batch.map((s) => ({ ...s, user_id: userId }));
    const { error } = await admin.from("health_heart_rate").upsert(rows, { onConflict: "user_id,recorded_at" });
    return error?.message ?? null;
  });
  const failed = errors.find((e) => e !== null);
  if (failed) {
    console.error("[health/shortcut] tętno:", failed);
    return "Nie udało się zapisać pomiarów tętna.";
  }
  return null;
}

function describeSaved({ daily, workouts, heartRateSamples, sleepSegments }: Parsed): string {
  const parts = [
    workouts.length ? `treningi: ${workouts.length}` : "",
    heartRateSamples.length ? `pomiary tętna: ${heartRateSamples.length}` : "",
    sleepSegments.length ? `odcinki snu: ${sleepSegments.length}` : "",
  ].filter(Boolean);
  return parts.length ? `Zapisano dane z ${daily.date}, ${parts.join(", ")}.` : `Zapisano dane z ${daily.date}.`;
}

async function saveHealthData(res: NextApiResponse, parsed: Parsed, token: string): Promise<void> {
  const admin = supabaseAdmin();
  const userId = await resolveShortcutUser(admin, token);
  if (!userId) {
    res.status(401).json({ error: "Brak autoryzacji (userId)." });
    return;
  }

  const { data: settings } = await admin
    .from("settings")
    .select("health_consent_at, health_consent_version")
    .eq("user_id", userId)
    .maybeSingle();
  if (!settings?.health_consent_at || settings.health_consent_version !== HEALTH_CONSENT_VERSION) {
    res.status(403).json({ error: "Brak zgody na zapis danych o zdrowiu. Udziel jej w ustawieniach aplikacji." });
    return;
  }

  // Cztery zapisy dotyczą różnych tabel i nie zależą od siebie – sekwencja tylko sumowała czas oczekiwania.
  const writers: Writer[] = [writeDaily, writeWorkouts, writeSleep, writeHeartRate].map(
    (write) => () => write(admin, userId, parsed)
  );
  const failure = (await Promise.all(writers.map((write) => write()))).find((f) => f !== null);
  if (failure) {
    res.status(500).json({ error: failure });
    return;
  }
  res.status(201).json({ success: true, message: describeSaved(parsed) });
}
