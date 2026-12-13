// pages/api/obsidian/letter-file.ts
//
// PDF pisma albo odpowiedzi z Obsidiana do modułu Pisma (bucket „letters”, tabela letter_attachments).
// POST ?id=<pismo>&kind=letter|response&name=<plik.pdf>, ciało: surowy PDF (Content-Type: application/pdf),
// token Skrótów w nagłówku Authorization. Limit rozmiaru niższy niż w aplikacji (limit ciała funkcji Vercel).

import type { NextApiRequest, NextApiResponse } from "next";
import { MAX_LETTER_ATTACHMENTS } from "@/config/limits";
import { allowMethods } from "@/lib/server/apiGuards";
import { clientIp, enforceRateLimit } from "@/lib/server/rateLimit";
import { looksLikeShortcutToken } from "@/lib/server/shortcutTokens";
import { extractShortcutToken, resolveShortcutUser } from "@/lib/server/shortcutAuth";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { safeName } from "@/lib/letterArchive";
import { looksLikePdf } from "@/lib/obsidianLetters";
import type { LetterFileKind } from "@/types/letters";

export const config = { api: { bodyParser: false } };

/** Funkcje Vercel przyjmują do 4,5 MB ciała żądania. */
const MAX_OBSIDIAN_PDF_BYTES = 4 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readBody(req: NextApiRequest, max: number): Promise<Uint8Array | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buf.length;
    if (size > max) return null;
    chunks.push(buf);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/**
 * Czy do tego pisma wolno dołożyć plik: pismo musi należeć do konta, a sekcja mieć wolne miejsce.
 * Zwraca odmowę albo null.
 */
async function checkLetterSlot(
  admin: ReturnType<typeof supabaseAdmin>,
  userId: string,
  id: string,
  kind: LetterFileKind
): Promise<{ status: number; error: string } | null> {
  const letter = await admin.from("letters").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (letter.error) throw letter.error;
  if (!letter.data) return { status: 404, error: "Nie znaleziono pisma." };
  const existing = await admin
    .from("letter_attachments")
    .select("id", { count: "exact", head: true })
    .eq("letter_id", id)
    .eq("user_id", userId)
    .eq("kind", kind);
  if (existing.error) throw existing.error;
  if ((existing.count ?? 0) >= MAX_LETTER_ATTACHMENTS) {
    return { status: 409, error: `Osiągnięto limit ${MAX_LETTER_ATTACHMENTS} plików w tej sekcji.` };
  }
  return null;
}

interface FileRequest {
  token: string;
  id: string;
  kind: LetterFileKind;
  fileName: string;
}

/** Token, identyfikator pisma, rodzaj pliku i nazwa – albo null, gdy odpowiedź z błędem już poszła. */
function readFileRequest(req: NextApiRequest, res: NextApiResponse): FileRequest | null {
  const token = extractShortcutToken(req);
  if (!looksLikeShortcutToken(token)) {
    res.status(401).json({ error: "Brak autoryzacji." });
    return null;
  }

  const id = typeof req.query.id === "string" ? req.query.id : "";
  const kindParam = typeof req.query.kind === "string" ? req.query.kind : "";
  const kind: LetterFileKind | null = kindParam === "response" || kindParam === "letter" ? kindParam : null;
  if (!UUID.test(id) || !kind) {
    res.status(400).json({ error: "Wymagane: id pisma i rodzaj pliku (letter albo response)." });
    return null;
  }

  const rawName = typeof req.query.name === "string" ? req.query.name : "pismo.pdf";
  return { token, id, kind, fileName: `${safeName(rawName.replace(/\.pdf$/i, ""), 100)}.pdf` };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (!allowMethods(req, res, ["POST"])) return;
  if (!(await enforceRateLimit(res, "obsidianLetters", clientIp(req)))) return;
  res.setHeader("Cache-Control", "private, no-store");

  const request = readFileRequest(req, res);
  if (!request) return;
  const { token, id, kind, fileName } = request;

  try {
    const body = await readBody(req, MAX_OBSIDIAN_PDF_BYTES);
    if (!body) {
      res.status(413).json({ error: "Plik jest za duży (limit 4 MB). Dodaj go w aplikacji." });
      return;
    }
    if (!looksLikePdf(body)) {
      res.status(415).json({ error: "To nie jest plik PDF." });
      return;
    }

    const admin = supabaseAdmin();
    const userId = await resolveShortcutUser(admin, token);
    if (!userId) {
      res.status(401).json({ error: "Brak autoryzacji." });
      return;
    }
    const refused = await checkLetterSlot(admin, userId, id, kind);
    if (refused) {
      res.status(refused.status).json({ error: refused.error });
      return;
    }

    const path = `${userId}/${id}/${kind}-${crypto.randomUUID()}.pdf`;
    const upload = await admin.storage.from("letters").upload(path, body, { contentType: "application/pdf" });
    if (upload.error) throw upload.error;
    const { error } = await admin.from("letter_attachments").insert({
      letter_id: id,
      user_id: userId,
      kind,
      storage_path: path,
      file_name: fileName,
      size_bytes: body.length,
    });
    if (error) {
      await admin.storage.from("letters").remove([path]);
      throw error;
    }
    res.status(201).json({ success: true, file_name: fileName, kind });
  } catch (err) {
    console.error("[obsidian/letter-file]", err instanceof Error ? err.message : "nieznany błąd");
    res.status(500).json({ error: "Nie udało się zapisać pliku. Spróbuj ponownie." });
  }
}
