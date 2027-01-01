// lib/share.tsx
//
// Udostępnianie: opis „Udostępniono / Od”, odczyt adresów powiązanych osób i id zaufanej osoby po adresie.
// Baza zwraca id tylko przy wzajemnym zaufaniu (supabase/sql/2026-12-29_sharing_trust.sql).

import { SupabaseClient } from "@supabase/supabase-js";

/** Adres, któremu nie można udostępnić: nie ma konta albo zaufanie nie jest wzajemne (celowo bez rozróżnienia). */
export class ShareNotAllowedError extends Error {
  constructor() {
    super("Nie można udostępnić. Ta osoba musi mieć konto i Twój adres na swojej liście zaufanych.");
    this.name = "ShareNotAllowedError";
  }
}

/** Komunikat błędu zapisu: powód odmowy udostępnienia albo tekst domyślny. */
export function shareErrorMessage(err: unknown, fallback: string): string {
  return err instanceof ShareNotAllowedError ? err.message : fallback;
}

/** Adresy powiązanych osób według id; brak wpisu = adres niedostępny. */
export async function fetchEmails(ids: string[], supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase.rpc("get_related_emails", { p_ids: ids });
  const rows = (data ?? []) as { id: string; email: string }[];
  return Object.fromEntries(rows.map((row) => [row.id, row.email]));
}

/** Adres jednej powiązanej osoby; pusty napis, gdy niedostępny. */
export async function getEmailById(id: string, supabase: SupabaseClient): Promise<string> {
  return (await fetchEmails([id], supabase))[id] ?? "";
}

export async function resolveSharedEmails<T extends { user_id: string; shared_with_id?: string | null }>(
  items: T[],
  userId: string,
  supabase: SupabaseClient,
  emailCacheRef: React.RefObject<Record<string, string>>
): Promise<(T & { display_share_info: string | null })[]> {
  const neededIds = Array.from(
    new Set(
      items
        .map((item) => (item.user_id === userId ? item.shared_with_id : item.user_id))
        .filter((id): id is string => typeof id === "string" && id !== userId && !emailCacheRef.current[id])
    )
  );

  if (neededIds.length > 0) {
    emailCacheRef.current = { ...emailCacheRef.current, ...(await fetchEmails(neededIds, supabase)) };
  }

  const currentEmails = emailCacheRef.current;

  return items.map((item) => {
    const isOwner = item.user_id === userId;
    const isPrivate = item.user_id === item.shared_with_id || item.shared_with_id === null;
    if (isPrivate) {
      return { ...item, display_share_info: null };
    }

    const targetId = isOwner ? item.shared_with_id : item.user_id;
    const email = targetId ? (currentEmails[targetId] ?? "...") : "";
    const displayShareInfo = isOwner ? `Udostępniono: ${email}` : `Od: ${email}`;
    return {
      ...item,
      display_share_info: displayShareInfo,
    };
  });
}

/**
 * Id osoby, której można udostępnić wpis. Pusty adres → null; adres bez wzajemnego zaufania →
 * `ShareNotAllowedError` (zapis nie może po cichu zostać „tylko dla mnie”).
 */
export async function getUserIdByEmail(
  email: string | null | undefined,
  supabase: SupabaseClient
): Promise<string | null> {
  if (!email?.trim()) return null;
  const { data, error } = await supabase.rpc("get_trusted_user_id", { p_email: email.trim().toLowerCase() });
  if (error) throw error;
  if (!data) throw new ShareNotAllowedError();
  return data as string;
}
