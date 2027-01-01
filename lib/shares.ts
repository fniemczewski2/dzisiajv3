// lib/shares.ts
//
// Udostępnianie: czy istniejące udostępnienie obejmuje daną treść i kto udostępnił swoją listę.

import type { ContentShare, SharedPerson, ShareSubject } from "@/types/shares";

const inFolder = (folder: string | null | undefined, parent: string): boolean =>
  Boolean(folder && (folder === parent || folder.startsWith(`${parent}/`)));

/** Cała lista obejmuje wszystko, folder – siebie, podfoldery i ich notatki, wpis – tylko siebie. */
export function shareCovers(share: Pick<ContentShare, "scope" | "target">, subject: ShareSubject): boolean {
  if (share.scope === "all") return true;
  if (share.scope === "folder") {
    return inFolder(subject.scope === "folder" ? subject.target : subject.folder, share.target);
  }
  return subject.scope === "item" && subject.target === share.target;
}

/** Osoby z co najmniej jednym udostępnieniem dla mnie, alfabetycznie. */
export function sharingPeople(incoming: readonly ContentShare[]): SharedPerson[] {
  const emails = new Map(incoming.map((share) => [share.user_id, share.email]));
  return [...emails].map(([id, email]) => ({ id, email })).sort((a, b) => a.email.localeCompare(b.email, "pl"));
}
