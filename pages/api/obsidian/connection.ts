// pages/api/obsidian/connection.ts
//
// GET – stan połączenia z vaultem (bez tokenów); PATCH { rootPath } – folder vaultu w OneDrive (sprawdzany
// w chmurze; zmiana folderu kasuje stan synchronizacji i decyzje o duplikatach); DELETE – odłączenie i usunięcie
// stanu synchronizacji. Pliki w chmurze i dane w aplikacji zostają bez zmian.

import type { NextApiRequest, NextApiResponse } from "next";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { CACHE_CONTROL } from "@/config/server";
import { allowMethods, requireUser } from "@/lib/server/apiGuards";
import { vaultAccessToken } from "@/lib/server/vaultConnection";
import { normalizeVaultRoot, oneDriveFolderExists } from "@/lib/obsidian/storage";

type Auth = NonNullable<Awaited<ReturnType<typeof requireUser>>>;

/** GET: stan połączenia vaultu. */
async function readConnection(res: NextApiResponse, { supabase, user }: Auth): Promise<void> {
  const { data } = await supabase
    .from("vault_connections")
    .select("provider, email, last_synced_at, root_path")
    .eq("user_id", user.id)
    .maybeSingle();
  res.status(200).json({
    connection: data
      ? { provider: data.provider, email: data.email, lastSyncedAt: data.last_synced_at, rootPath: data.root_path }
      : null,
  });
}

/** Sprawdzenie, czy wskazany folder istnieje w OneDrive; tekst oznacza odmowę z tym komunikatem. */
async function checkOneDriveFolder(
  supabase: Auth["supabase"],
  conn: Parameters<typeof vaultAccessToken>[1],
  rootPath: string
): Promise<{ status: number; error: string } | null> {
  const token = await vaultAccessToken(supabase, conn);
  if (!token) return { status: 401, error: "Połączenie wygasło. Połącz chmurę ponownie." };
  try {
    if (!(await oneDriveFolderExists(token, rootPath))) {
      return { status: 404, error: `Nie znaleziono folderu „${rootPath}” w OneDrive.` };
    }
  } catch (err) {
    console.error("[obsidian/connection] folder:", err instanceof Error ? err.message : err);
    return { status: 502, error: "Nie udało się sprawdzić folderu. Połącz OneDrive ponownie (nowe uprawnienia)." };
  }
  return null;
}

/** PATCH: wybór folderu vaultu w OneDrive. */
async function updateRootPath(req: NextApiRequest, res: NextApiResponse, { supabase, user }: Auth): Promise<void> {
  const raw = (req.body as { rootPath?: unknown } | undefined)?.rootPath;
  if (typeof raw !== "string" || raw.length > 300) {
    res.status(400).json({ error: "Podaj ścieżkę folderu." });
    return;
  }
  const rootPath = normalizeVaultRoot(raw);
  if (raw.trim() && !rootPath) {
    res.status(400).json({ error: "Nieprawidłowa ścieżka folderu." });
    return;
  }
  const { data: conn } = await supabase
    .from("vault_connections")
    .select("user_id, provider, access_token, refresh_token, expires_at, root_path")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!conn) {
    res.status(404).json({ error: "Najpierw połącz OneDrive." });
    return;
  }
  if (conn.provider !== "onedrive") {
    res.status(400).json({ error: "Wybór folderu jest dostępny tylko dla OneDrive." });
    return;
  }
  if (rootPath) {
    const refused = await checkOneDriveFolder(supabase, conn, rootPath);
    if (refused) {
      res.status(refused.status).json({ error: refused.error });
      return;
    }
  }
  // Zmiana folderu unieważnia stan synchronizacji – pliki w nowym folderze to inne pliki.
  if ((conn.root_path ?? null) !== rootPath) await clearSyncState(supabase, user.id);
  const { error } = await supabase
    .from("vault_connections")
    .update({ root_path: rootPath, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);
  if (error) {
    res.status(500).json({ error: "Nie udało się zapisać folderu." });
    return;
  }
  res.status(200).json({ rootPath });
}

async function clearSyncState(supabase: Auth["supabase"], userId: string): Promise<void> {
  await supabase.from("vault_sync_state").delete().eq("user_id", userId);
  await supabase.from("vault_import_decisions").delete().eq("user_id", userId);
}

/** DELETE: odłączenie vaultu razem ze stanem synchronizacji. */
async function disconnect(res: NextApiResponse, { supabase, user }: Auth): Promise<void> {
  await clearSyncState(supabase, user.id);
  const { error } = await supabase.from("vault_connections").delete().eq("user_id", user.id);
  if (error) {
    res.status(500).json({ error: "Nie udało się odłączyć vaultu." });
    return;
  }
  res.status(204).end();
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (!allowMethods(req, res, ["GET", "PATCH", "DELETE"])) return;
  const auth = await requireUser(req, res);
  if (!auth) return;
  if (!(await enforceRateLimit(res, "vaultConnection", auth.user.id))) return;
  res.setHeader("Cache-Control", CACHE_CONTROL.private);

  if (req.method === "GET") return readConnection(res, auth);
  if (req.method === "PATCH") return updateRootPath(req, res, auth);
  return disconnect(res, auth);
}
