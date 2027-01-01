// types/shares.ts
//
// Udostępnianie treści tylko do odczytu (tabela content_shares).

export type ShareKind = "movies" | "recipes" | "notes";
/** Cała lista, folder notatek z podfolderami albo pojedynczy wpis. */
export type ShareScope = "all" | "folder" | "item";

/** `user_id` – właściciel, `shared_with_id` – odbiorca. */
export interface ContentShare {
  id: string;
  user_id: string;
  shared_with_id: string;
  kind: ShareKind;
  scope: ShareScope;
  /** Nazwa folderu albo id wpisu; pusty przy całej liście. */
  target: string;
  created_at: string;
  /** Adres drugiej osoby. */
  email: string;
}

/** To, co się udostępnia. */
export interface ShareSubject {
  scope: ShareScope;
  target: string;
  /** Nazwa na liście wyboru. */
  label: string;
  /** Folder udostępnianej notatki – może już być objęta udostępnieniem folderu. */
  folder?: string | null;
}

/** Osoba, która udostępniła swoją listę. */
export interface SharedPerson {
  id: string;
  email: string;
}

/** Udostępnianie z perspektywy właściciela – przekazywane do list i paneli. */
export interface OwnSharing {
  outgoing: readonly ContentShare[];
  onShare: (email: string, subject: ShareSubject) => Promise<boolean>;
  onRemove: (share: ContentShare) => void;
}
