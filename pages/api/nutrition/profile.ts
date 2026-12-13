// pages/api/nutrition/profile.ts
//
// Profil żywieniowy: płeć, wiek, masa, wzrost, aktywność, dieta i wykluczenia.
// To dane dotyczące zdrowia (art. 9 RODO), dlatego nie trafiają do bazy jawnie – treść jest szyfrowana
// kluczem serwera (lib/server/tokenCrypto.ts), a przeglądarka nigdy nie odpytuje tabeli bezpośrednio.
//
//   GET  → odszyfrowany profil zalogowanego użytkownika (albo null, gdy go nie ma)
//   PUT  → zapis profilu po walidacji zakresów
//   DELETE → usunięcie profilu (prawo do usunięcia danych)

import type { NextApiRequest, NextApiResponse } from "next";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { allowMethods, requireUser } from "@/lib/server/apiGuards";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { decryptToken, encryptToken } from "@/lib/server/tokenCrypto";
import { DIETS, type Activity, type DietKey, type NutritionProfile, type Sex } from "@/lib/nutrition/nutrients";
import { NUTRITION_CONSENT_VERSION } from "@/config/constants";

/** Granice zdroworozsądkowe – profil poza nimi dawałby bezsensowne normy. */
const LIMITS = {
  age: { min: 13, max: 120 },
  weightKg: { min: 25, max: 350 },
  heightCm: { min: 100, max: 250 },
} as const;

const SEXES = new Set<Sex>(["female", "male"]);
const ACTIVITIES = new Set<Activity>(["low", "moderate", "high", "veryHigh"]);

export interface StoredDietProfile extends NutritionProfile {
  /** Składniki wykluczone z podpowiedzi (np. laktoza, orzechy). */
  exclusions: string[];
}

function inRange(value: unknown, { min, max }: { min: number; max: number }): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

/** Walidacja ładunku; null, gdy którekolwiek pole jest poza zakresem albo nieznane. */
function parseProfile(body: unknown): StoredDietProfile | null {
  const b = body as Partial<StoredDietProfile> | null;
  if (!b || typeof b !== "object") return null;
  if (!SEXES.has(b.sex as Sex)) return null;
  if (!ACTIVITIES.has(b.activity as Activity)) return null;
  if (typeof b.diet !== "string" || !(b.diet in DIETS)) return null;
  if (!inRange(b.age, LIMITS.age) || !inRange(b.weightKg, LIMITS.weightKg) || !inRange(b.heightCm, LIMITS.heightCm)) {
    return null;
  }
  const exclusions = Array.isArray(b.exclusions)
    ? b.exclusions.filter((e): e is string => typeof e === "string").map((e) => e.trim().slice(0, 60))
    : [];
  return {
    sex: b.sex as Sex,
    age: b.age,
    weightKg: b.weightKg,
    heightCm: b.heightCm,
    activity: b.activity as Activity,
    diet: b.diet as DietKey,
    exclusions: exclusions.slice(0, 20),
  };
}

type Admin = ReturnType<typeof supabaseAdmin>;

/** GET: zapisany profil i wersja zgody. */
async function readProfile(res: NextApiResponse, admin: Admin, userId: string) {
  const { data } = await admin
    .from("diet_profiles")
    .select("profile_encrypted, consent_version")
    .eq("user_id", userId)
    .maybeSingle<{ profile_encrypted: string; consent_version: string | null }>();
  if (!data) return res.json({ profile: null, consentVersion: null, requiredConsent: NUTRITION_CONSENT_VERSION });
  return res.json({
    profile: JSON.parse(decryptToken(data.profile_encrypted)) as StoredDietProfile,
    consentVersion: data.consent_version,
    requiredConsent: NUTRITION_CONSENT_VERSION,
  });
}

/** PUT: zapis profilu; bez aktualnej zgody nic nie zapisujemy. */
async function saveProfile(req: NextApiRequest, res: NextApiResponse, admin: Admin, userId: string) {
  const profile = parseProfile(req.body);
  if (!profile) return res.status(400).json({ error: "Nieprawidłowe dane profilu." });
  // Dane o żywieniu to dane szczególnej kategorii: bez aktualnej zgody nie przyjmujemy ich wcale.
  const consent = (req.body as { consentVersion?: unknown })?.consentVersion;
  if (consent !== NUTRITION_CONSENT_VERSION) {
    return res.status(403).json({ error: "Wymagana zgoda na przetwarzanie danych żywieniowych." });
  }
  const { error } = await admin.from("diet_profiles").upsert(
    {
      user_id: userId,
      profile_encrypted: encryptToken(JSON.stringify(profile)),
      consent_version: NUTRITION_CONSENT_VERSION,
      consent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) throw error;
  return res.json({ profile, consentVersion: NUTRITION_CONSENT_VERSION });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET", "PUT", "DELETE"])) return;
  const auth = await requireUser(req, res);
  if (!auth) return;
  if (!(await enforceRateLimit(res, "nutritionProfile", auth.user.id))) return;

  const admin = supabaseAdmin();
  const userId = auth.user.id;

  try {
    if (req.method === "GET") return await readProfile(res, admin, userId);
    if (req.method === "PUT") return await saveProfile(req, res, admin, userId);

    const { error } = await admin.from("diet_profiles").delete().eq("user_id", userId);
    if (error) throw error;
    // Cofnięcie zgody kasuje profil razem ze śladem zgody.
    return res.json({ profile: null, consentVersion: null });
  } catch (err) {
    // Treść błędu może zawierać fragmenty danych – do logu trafia sam komunikat, do klienta nic.
    console.error("[nutrition/profile]", err instanceof Error ? err.message : "nieznany błąd");
    return res.status(500).json({ error: "Nie udało się zapisać profilu." });
  }
}
