// lib/letterCases.ts
//
// Sprawy i numerowanie pism w ich ramach. Sygnatura należy do sprawy (1.12.2026.U), a każde pismo w niej
// dostaje przyrostek z numerem kolejnym (-1, -2), niezależnie od kierunku.
//
// Te same reguły są zapisane w triggerze (supabase/sql/2027-01-01_letter_numbering.sql); tutaj służą
// do podglądu przed zapisem i do rozpoznania sprawy w temacie wiadomości.

/** Sygnatura pisma w sprawie: „1.12.2026.U-1”. */
export function letterSignature(caseSignature: string, itemNumber: number): string {
  return `${caseSignature}-${Math.max(1, itemNumber)}`;
}

/** Numer kolejny nowego pisma w sprawie. */
export function nextItemNumber(existing: readonly number[]): number {
  return existing.reduce((max, n) => (Number.isFinite(n) && n > max ? n : max), 0) + 1;
}

/** Sygnatura sprawy z sygnatury pisma: „1.12.2026.U-3” (dawniej „/3”) → „1.12.2026.U”. */
export function caseSignatureOf(letterSignatureValue: string): string {
  return letterSignatureValue.trim().replace(/[-/]\d{1,3}$/, "");
}

/**
 * Sygnatura znaleziona w temacie wiadomości. Format: liczba.miesiąc.rok.KOD z opcjonalnym „-n” lub „/n”.
 * Temat bywa obudowany („Re: … 1.12.2026.U/3 – odpowiedź”), więc szukamy wzorca w całym tekście.
 */
export function signatureFromSubject(subject: string): string | null {
  const match = /\b(\d{1,5}\.\d{2}\.\d{4}\.[\p{Lu}\d]{1,3})([-/]\d{1,3})?\b/u.exec(subject ?? "");
  return match ? match[1] : null;
}

/** Bez spacji i wielkości liter: urzędy piszą tę samą sygnaturę różnie („RSoW 3322/25/KB”, „RSoW3322/25/KB”). */
const compact = (value: string) => value.replaceAll(/\s+/g, "").toLocaleLowerCase("pl");

/**
 * Sprawa po sygnaturze obcej (urzędu) znalezionej w temacie lub treści. Krótkie wpisy są pomijane,
 * a dwie pasujące sprawy (pismo zbiorcze) dają null – nie zgadujemy.
 */
export function caseByExternalRef<T extends { external_refs: string[] | null }>(
  text: string,
  cases: readonly T[]
): T | null {
  const haystack = compact(text);
  const found = cases.filter((c) =>
    (c.external_refs ?? []).some((r) => compact(r).length >= 6 && haystack.includes(compact(r)))
  );
  return found.length === 1 ? found[0] : null;
}

const AUTO_REPLY_SUBJECT =
  /^\s*(?:(?:fwd?|pd|re|odp):\s*)*(automatyczna odpowiedź|odpowiedź automatyczna|automatic reply|auto[- ]?reply|autoreply)/i;

/** Autoodpowiedź rozpoznana po temacie (także przekazana dalej). */
export function isAutoReplySubject(subject: string): boolean {
  return AUTO_REPLY_SUBJECT.test(subject ?? "");
}

/** Adres z nagłówka „Nazwa <adres@domena>”; bez nawiasów zwraca całość. Bez wyrażenia regularnego,
 *  bo wzorzec z „.*” na obu końcach ma wykładniczy czas na tekście bez nawiasów. */
const normalizeAddress = (value: string): string => {
  const open = value.indexOf("<");
  const close = value.lastIndexOf(">");
  const inner = open >= 0 && close > open ? value.slice(open + 1, close) : value;
  return inner.trim().toLocaleLowerCase("en");
};

/**
 * Czy nadawca może dopisywać pisma do spraw. Pusta lista dopuszcza każdego – adres jest wtedy
 * otwartym kanałem zapisu, co jest świadomą decyzją użytkownika, a nie stanem domyślnym bez ostrzeżenia.
 * Wpis bez znaku „@” działa jak domena: „gov.pl” dopuszcza każdy adres w tej domenie i poddomenach.
 */
export function isSenderAllowed(from: string, allowed: readonly string[]): boolean {
  if (allowed.length === 0) return true;
  const sender = normalizeAddress(from);
  if (!sender.includes("@")) return false;
  const domain = sender.slice(sender.indexOf("@") + 1);
  return allowed.some((entry) => {
    const rule = entry.trim().toLocaleLowerCase("en");
    if (!rule) return false;
    if (rule.includes("@")) return rule === sender;
    return domain === rule || domain.endsWith(`.${rule}`);
  });
}

/** Minimum potrzebne do pogrupowania pism w sprawy. */
export interface LetterInCase {
  id: string;
  case_id: string | null;
  case_item_number: number | null;
  signature: string;
  recipient: string;
  issue_date: string;
}

export interface LetterCaseGroup<T extends LetterInCase> {
  /** Klucz listy: id sprawy albo id pisma sprzed wprowadzenia spraw. */
  key: string;
  caseId: string | null;
  /** Sygnatura sprawy, czyli sygnatura pierwszego pisma bez przyrostka. */
  signature: string;
  recipient: string;
  /** Pisma w kolejności chronologicznej (numer w sprawie, przy jego braku data pisma). */
  letters: T[];
}

/**
 * Grupuje pisma w sprawy, zachowując kolejność wejścia (pisma przychodzą posortowane malejąco
 * datą, więc najnowsza sprawa jest pierwsza). Pismo bez sprawy tworzy grupę jednoelementową –
 * dzięki temu widok działa także przed uruchomieniem migracji zakładającej sprawy.
 */
export function groupLettersByCase<T extends LetterInCase>(letters: readonly T[]): LetterCaseGroup<T>[] {
  const groups = new Map<string, LetterCaseGroup<T>>();
  for (const letter of letters) {
    const key = letter.case_id ?? `letter:${letter.id}`;
    const group = groups.get(key);
    if (group) {
      group.letters.push(letter);
      continue;
    }
    groups.set(key, {
      key,
      caseId: letter.case_id,
      signature: caseSignatureOf(letter.signature),
      recipient: letter.recipient,
      letters: [letter],
    });
  }
  for (const group of groups.values()) {
    group.letters.sort(
      (a, b) => (a.case_item_number ?? 1) - (b.case_item_number ?? 1) || a.issue_date.localeCompare(b.issue_date)
    );
    group.signature = caseSignatureOf(group.letters[0].signature);
    group.recipient = group.letters[0].recipient;
  }
  return [...groups.values()];
}

/** Maksymalna liczba wpisów na liście dozwolonych nadawców (ten sam limit co w bazie). */
export const MAX_ALLOWED_SENDERS = 50;

const SENDER_DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const SENDER_EMAIL = /^[^\s@]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/**
 * Lista dozwolonych nadawców do zapisu: pełne adresy albo same domeny, małymi literami, bez powtórzeń.
 * Wpis w złym formacie jest pomijany – zapisanie go dawałoby złudzenie ochrony, bo nigdy by nie pasował.
 */
export function normalizeSenderList(entries: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of entries) {
    const entry = raw.trim().toLocaleLowerCase("en").replace(/^@/, "");
    if (!entry || out.includes(entry)) continue;
    if (!SENDER_EMAIL.test(entry) && !SENDER_DOMAIN.test(entry)) continue;
    out.push(entry);
    if (out.length >= MAX_ALLOWED_SENDERS) break;
  }
  return out;
}

/**
 * Pisma, przy których pokazujemy przykładową treść: wychodzące, niewysłane (bez daty złożenia i załącznika),
 * najwyżej jedno na sprawę – ostatnie takie na liście sprawy.
 */
export function draftPreviewIds(
  groups: readonly {
    letters: readonly { id: string; direction?: string | null; sent_date?: string | null }[];
  }[],
  hasFiles: (letterId: string) => boolean
): Set<string> {
  const ids = new Set<string>();
  for (const group of groups) {
    const draft = group.letters.findLast((l) => l.direction !== "in" && !l.sent_date && !hasFiles(l.id));
    if (draft) ids.add(draft.id);
  }
  return ids;
}

/** Pismo wychodzące z terminem odpowiedzi, złożone i bez odpowiedzi. */
export function isAwaitingResponse(l: {
  direction?: string | null;
  status?: string | null;
  sent_date?: string | null;
  response_date?: string | null;
  response_received_date?: string | null;
}): boolean {
  return (
    l.direction !== "in" &&
    l.status === "wysłane" &&
    Boolean(l.sent_date) &&
    Boolean(l.response_date) &&
    !l.response_received_date
  );
}

/** Sprawy z pismem oczekującym na odpowiedź na początek (najbliższy termin pierwszy); reszta bez zmian. */
export function awaitingFirst<G extends { letters: readonly Parameters<typeof isAwaitingResponse>[0][] }>(
  groups: readonly G[]
): G[] {
  const term = (g: G) =>
    g.letters
      .filter(isAwaitingResponse)
      .map((l) => l.response_date!)
      .sort()[0] ?? "9999";
  return [...groups].sort((a, b) => term(a).localeCompare(term(b)));
}
