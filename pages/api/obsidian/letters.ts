// pages/api/obsidian/letters.ts
//
// Obsidian (wtyczka „Zeszyt – pisma”) ↔ moduł Pisma, tokenem Skrótów (jak /api/obsidian/tasks).
// GET [?id=…]       → { letters: ObsidianLetterDto[] } – ostatnie pisma (albo jedno) z liczbą załączników.
// POST  { category, recipient, description, issue_date?, sent_date?, status?, title?, … } → pismo z sygnaturą
//       i terminem odpowiedzi (art. 57 KPA od daty złożenia albo pisma, gdy nie podano).
// PATCH ?id=…  { dowolne pola pisma poza kategorią i sygnaturą, recompute? } → zaktualizowane pismo.
// Pola i ich odpowiedniki we frontmatterze notatek: lib/obsidianLetters.ts.

import type { NextApiRequest, NextApiResponse } from "next";
import { allowMethods } from "@/lib/server/apiGuards";
import { clientIp, enforceRateLimit } from "@/lib/server/rateLimit";
import { looksLikeShortcutToken } from "@/lib/server/shortcutTokens";
import { extractShortcutToken, resolveShortcutUser } from "@/lib/server/shortcutAuth";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { getAppDate } from "@/lib/dateUtils";
import { readLetterCreate, readLetterPatch, toObsidianLetter } from "@/lib/obsidianLetters";
import type { Letter, LetterFileKind } from "@/types/letters";
import { cols } from "@/lib/db/columns";

export const config = { api: { bodyParser: { sizeLimit: "64kb" } } };

const LETTER_COLUMNS = cols("letters");
const MAX_LISTED = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Admin = ReturnType<typeof supabaseAdmin>;

/** Rodzaje załączników dla wskazanych pism (do pola `pliki` w notatce). */
async function attachmentsFor(admin: Admin, userId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const { data, error } = await admin
    .from("letter_attachments")
    .select("letter_id, kind")
    .eq("user_id", userId)
    .in("letter_id", ids);
  if (error) throw error;
  return (data ?? []) as { letter_id: string; kind: LetterFileKind }[];
}

/** GET: jedno pismo (?id=) albo lista ostatnich. */
async function listLetters(req: NextApiRequest, res: NextApiResponse, admin: Admin, userId: string) {
  const one = typeof req.query.id === "string" ? req.query.id : null;
  if (one !== null && !UUID.test(one)) {
    res.status(400).json({ error: "Nieprawidłowy identyfikator pisma." });
    return;
  }
  let query = admin.from("letters").select(LETTER_COLUMNS).eq("user_id", userId);
  if (one) query = query.eq("id", one);
  const { data, error } = await query.order("issue_date", { ascending: false }).limit(MAX_LISTED);
  if (error) throw error;
  const letters = (data ?? []) as Letter[];
  const attachments = await attachmentsFor(
    admin,
    userId,
    letters.map((l) => l.id)
  );
  res.status(200).json({ letters: letters.map((l) => toObsidianLetter(l, attachments)) });
}

/** POST: nowe pismo z wtyczki. */
async function createLetter(req: NextApiRequest, res: NextApiResponse, admin: Admin, userId: string) {
  const draft = readLetterCreate(req.body, getAppDate());
  if ("error" in draft) {
    res.status(400).json({ error: draft.error });
    return;
  }
  const { data, error } = await admin
    .from("letters")
    .insert({ user_id: userId, ...draft })
    .select(LETTER_COLUMNS)
    .single();
  if (error) throw error;
  res.status(201).json({ letter: toObsidianLetter(data as Letter, []) });
}

/** PATCH: zmiana pola pisma; pismo cudze albo nieistniejące daje 404. */
async function patchLetter(req: NextApiRequest, res: NextApiResponse, admin: Admin, userId: string) {
  const id = typeof req.query.id === "string" ? req.query.id : "";
  if (!UUID.test(id)) {
    res.status(400).json({ error: "Nieprawidłowy identyfikator pisma." });
    return;
  }
  const current = await admin.from("letters").select(LETTER_COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (current.error) throw current.error;
  if (!current.data) {
    res.status(404).json({ error: "Nie znaleziono pisma." });
    return;
  }
  const patch = readLetterPatch(req.body, current.data as Letter);
  if ("error" in patch) {
    res.status(400).json({ error: patch.error });
    return;
  }
  const { data, error } = await admin
    .from("letters")
    .update(patch)
    .eq("id", id)
    .eq("user_id", userId)
    .select(LETTER_COLUMNS)
    .single();
  if (error) throw error;
  const letter = data as Letter;
  res.status(200).json({ letter: toObsidianLetter(letter, await attachmentsFor(admin, userId, [letter.id])) });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (!allowMethods(req, res, ["GET", "POST", "PATCH"])) return;
  if (!(await enforceRateLimit(res, "obsidianLetters", clientIp(req)))) return;
  res.setHeader("Cache-Control", "private, no-store");

  const token = extractShortcutToken(req);
  if (!looksLikeShortcutToken(token)) {
    res.status(401).json({ error: "Brak autoryzacji." });
    return;
  }

  try {
    const admin = supabaseAdmin();
    const userId = await resolveShortcutUser(admin, token);
    if (!userId) {
      res.status(401).json({ error: "Brak autoryzacji." });
      return;
    }
    if (req.method === "GET") return await listLetters(req, res, admin, userId);
    if (req.method === "POST") return await createLetter(req, res, admin, userId);
    return await patchLetter(req, res, admin, userId);
  } catch (err) {
    console.error("[obsidian/letters]", err instanceof Error ? err.message : "nieznany błąd");
    res.status(500).json({ error: "Nie udało się przetworzyć pisma. Spróbuj ponownie." });
  }
}
