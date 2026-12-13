// lib/mentionTargets.ts
//
// Rozwiązanie powiązania (@Osoba, !Zadanie, $Rachunek) na identyfikator wpisu i stronę modułu. Dopasowanie:
// najpierw dokładna nazwa (bez wielkości liter), potem nazwa zaczynająca się od tekstu; zadania niezakończone
// mają pierwszeństwo. Strona docelowa otwiera wpis z parametru `?focus=<id>` (hooks/useFocusTarget.ts).

import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeLikePattern } from "@/lib/postgrestFilters";
import type { MentionKind } from "@/lib/mentions";
import { parseEventDate } from "@/lib/dateUtils";

/** Strona otwierana po kliknięciu powiązania, zanim poznamy trafiony wpis. */
export const MENTION_HREF: Readonly<Record<MentionKind, string>> = {
  person: "/people",
  task: "/tasks",
  bill: "/bills",
};

/** Reguły cykliczne mają własną stronę – rachunki jednorazowe (transakcje) są na /bills. */
const RECURRING_BILLS_HREF = "/bills/recurring";

export const MENTION_LABEL: Readonly<Record<MentionKind, string>> = {
  person: "osobę",
  task: "zadanie",
  bill: "rachunek",
};

const norm = (value: string) => value.trim().toLocaleLowerCase("pl");

interface Candidate {
  id: string;
  label: string;
  done?: boolean;
  /** Data utworzenia wpisu (ISO); rozstrzyga remis przy powtórzonych nazwach. */
  createdAt?: string | null;
  /** Strona, na której wpis jest widoczny; bez niej – domyślna strona modułu. */
  href?: string;
}

/** Trafiony wpis: identyfikator i strona, na której go pokazujemy. */
export interface MentionTarget {
  id: string;
  href: string;
}

/**
 * Najlepsze dopasowanie nazwy: dokładne przed prefiksowym, niezakończone przed zakończonymi,
 * a przy tym samym wyniku – wpis najmłodszy. Nazwy zadań i rachunków mogą się powtarzać
 * (np. ten sam rachunek co miesiąc), więc odwołanie prowadzi do ostatnio dodanego.
 */
export function pickCandidate(name: string, candidates: readonly Candidate[]): string | null {
  return pickCandidateEntry(name, candidates)?.id ?? null;
}

/** Jak `pickCandidate`, ale zwraca cały wpis – potrzebna jest też jego strona. */
function pickCandidateEntry(name: string, candidates: readonly Candidate[]): Candidate | null {
  const wanted = norm(name);
  const score = (c: Candidate) => (norm(c.label) === wanted ? 0 : 2) + (c.done ? 1 : 0);
  // created_at zapisywane jest z sufiksem „+00” (lib/dateUtils.ts), którego Date.parse nie rozumie.
  const created = (c: Candidate) => {
    if (!c.createdAt) return 0;
    const t = parseEventDate(c.createdAt).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  const matching = candidates.filter((c) => norm(c.label).startsWith(wanted));
  matching.sort((a, b) => score(a) - score(b) || created(b) - created(a));
  return matching[0] ?? null;
}

const LIMIT = 20;

async function candidatesFor(supabase: SupabaseClient, kind: MentionKind, name: string): Promise<Candidate[]> {
  const prefix = `${escapeLikePattern(name.trim())}%`;
  if (kind === "task") {
    const { data, error } = await supabase
      .from("tasks")
      .select("id, title, status, created_at")
      .ilike("title", prefix)
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error) throw error;
    return (data ?? []).map((t) => ({
      id: String(t.id),
      label: String(t.title),
      done: t.status === "done",
      createdAt: t.created_at as string | null,
    }));
  }
  if (kind === "bill") return billCandidates(supabase, prefix);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const { data, error } = await supabase
    .from("people")
    .select("id, first_name, last_name")
    .ilike("first_name", `${escapeLikePattern(first)}%`)
    .limit(LIMIT);
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: String(p.id), label: `${p.first_name} ${p.last_name ?? ""}`.trim() }));
}

/**
 * `$nazwa` obejmuje oba rodzaje rachunków: regułę cykliczną i pojedynczą transakcję.
 * Wyszukiwane równolegle, bo to dwie niezależne tabele i dwie różne strony.
 */
async function billCandidates(supabase: SupabaseClient, prefix: string): Promise<Candidate[]> {
  const [recurring, transactions] = await Promise.all([
    supabase
      .from("recurring_bills")
      .select("id, name, active, created_at")
      .ilike("name", prefix)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("transactions")
      .select("id, description, created_at")
      .ilike("description", prefix)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);
  if (recurring.error) throw recurring.error;
  if (transactions.error) throw transactions.error;

  return [
    ...(recurring.data ?? []).map((b) => ({
      id: String(b.id),
      label: String(b.name),
      done: b.active === false,
      createdAt: b.created_at as string | null,
      href: RECURRING_BILLS_HREF,
    })),
    ...(transactions.data ?? []).map((t) => ({
      id: String(t.id),
      label: String(t.description ?? ""),
      createdAt: t.created_at as string | null,
      href: MENTION_HREF.bill,
    })),
  ];
}

/** Wpis dla powiązania albo null (brak takiego wpisu). RLS ogranicza wynik do danych osoby. */
export async function resolveMention(
  supabase: SupabaseClient,
  kind: MentionKind,
  name: string
): Promise<MentionTarget | null> {
  if (!name.trim()) return null;
  const match = pickCandidateEntry(name, await candidatesFor(supabase, kind, name));
  return match ? { id: match.id, href: match.href ?? MENTION_HREF[kind] } : null;
}
