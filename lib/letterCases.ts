// lib/letterCases.ts
//
// Sprawy i numerowanie pism w ich ramach. Sygnatura należy do sprawy (1.12.2026.U), a kolejne pisma
// dostają przyrostek (/2, /3). Pierwsze pismo zachowuje sygnaturę sprawy bez przyrostka, bo tak
// wyglądają pisma wysłane przed wprowadzeniem spraw – numery widnieją w korespondencji z organami
// i zmiana wsteczna byłaby zmianą dokumentu, nie danych.
//
// Te same reguły są zapisane w triggerach (supabase/sql/2026-12-10_letter_cases.sql); tutaj służą
// do podglądu przed zapisem i do rozpoznania sprawy w temacie wiadomości dosłanej pocztą.

/** Sygnatura pisma w sprawie: pierwsze bez przyrostka, kolejne z „/n”. */
export function letterSignature(caseSignature: string, itemNumber: number): string {
  return itemNumber <= 1 ? caseSignature : `${caseSignature}/${itemNumber}`;
}

/** Numer kolejny nowego pisma w sprawie. */
export function nextItemNumber(existing: readonly number[]): number {
  return existing.reduce((max, n) => (Number.isFinite(n) && n > max ? n : max), 0) + 1;
}

/** Sygnatura sprawy z sygnatury pisma: „1.12.2026.U/3” → „1.12.2026.U”. */
export function caseSignatureOf(letterSignatureValue: string): string {
  return letterSignatureValue.split("/")[0].trim();
}

/**
 * Sygnatura znaleziona w temacie wiadomości. Format: liczba.miesiąc.rok.KOD z opcjonalnym „/n”.
 * Temat bywa obudowany („Re: … 1.12.2026.U/3 – odpowiedź”), więc szukamy wzorca w całym tekście.
 */
export function signatureFromSubject(subject: string): string | null {
  const match = /\b(\d{1,5}\.\d{2}\.\d{4}\.[\p{Lu}\d]{1,3})(\/\d{1,3})?\b/u.exec(subject ?? "");
  return match ? match[1] : null;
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
