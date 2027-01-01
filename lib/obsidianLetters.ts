// lib/obsidianLetters.ts
//
// Pisma z Obsidiana (wtyczka „Zeszyt – pisma”) ↔ tabela letters. Czyste funkcje bez bazy: walidacja danych
// z wtyczki, wiersz do zapisu, termin odpowiedzi (art. 57 KPA) i odpowiedź API dla wtyczki.
// Pola są te same po obu stronach (tabela mapowania: docs/API.md, sekcja „Pisma: pola wspólne z Obsidianem”).

import {
  LETTER_CATEGORIES,
  LETTER_STATUSES,
  type Letter,
  type LetterCategory,
  type LetterDirection,
  type LetterFileKind,
  type LetterStatus,
} from "@/types/letters";
import { responseTermsFor, suggestResponseDate, termStart } from "@/lib/letterTerms";
import {
  MAX_OBSIDIAN_CATEGORY_OTHER,
  MAX_OBSIDIAN_LETTER_DESCRIPTION,
  MAX_OBSIDIAN_LETTER_RECIPIENT,
  MAX_OBSIDIAN_LIST_ITEM,
  MAX_OBSIDIAN_LIST_ITEMS,
} from "@/config/limits";

/** Kod kategorii „Inne” – jak w formularzu pism (maks. 3 znaki). */
const CATEGORY_CODE = /^[\p{Lu}\d]{1,3}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** RRRR-MM-DD istniejącej daty. */
export function isValidDay(v: unknown): v is string {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}

const isCategory = (v: unknown): v is LetterCategory =>
  typeof v === "string" && (LETTER_CATEGORIES as readonly string[]).includes(v);
const isStatus = (v: unknown): v is LetterStatus =>
  typeof v === "string" && (LETTER_STATUSES as readonly string[]).includes(v);

/** Znacznik błędnej wartości (odrębny od każdego stringa). */
const INVALID: unique symbol = Symbol("invalid");
type Read<T> = T | null | undefined | typeof INVALID;

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replaceAll("\r\n", "\n").trim();
  return t.length > 0 && t.length <= max ? t : null;
};

/** Pole opcjonalne: undefined – nie zmieniaj, null – wyczyść, wartość – ustaw; INVALID – błąd. */
function optional<T>(v: unknown, read: (x: unknown) => T | null): Read<T> {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const r = read(v);
  return r === null ? INVALID : r;
}

function list(v: unknown): Read<string[]> {
  if (v === undefined) return undefined;
  if (v === null) return [];
  if (!Array.isArray(v) || v.length > MAX_OBSIDIAN_LIST_ITEMS) return INVALID;
  const items = v.map((x) => (typeof x === "string" ? x.trim() : null));
  if (items.some((x) => x === null || x.length > MAX_OBSIDIAN_LIST_ITEM)) return INVALID;
  return (items as string[]).filter(Boolean);
}

/** Pola tekstowe wspólne dla pisma i notatki: [nazwa kolumny, maks. długość]. */
const TEXT_FIELDS = [
  ["sender", 200],
  ["title", 200],
  ["subtitle", 300],
  ["case_number", 100],
  ["issue_place", 100],
  ["channel", 50],
  ["incident_place", 200],
] as const;
const DATE_FIELDS = ["sent_date", "response_received_date", "incident_date"] as const;
const LIST_FIELDS = ["enclosures", "copies_to"] as const;

type TextField = (typeof TEXT_FIELDS)[number][0];
type DateField = (typeof DATE_FIELDS)[number];
type ListField = (typeof LIST_FIELDS)[number];

export type ObsidianLetterFields = Partial<Record<TextField | DateField, string | null>> &
  Partial<Record<ListField, string[]>> & {
    status?: LetterStatus;
    term_id?: string | null;
    issue_date?: string;
    response_date?: string | null;
    recipient?: string;
    description?: string;
    license_plate_number?: string | null;
  };

export interface ObsidianLetterCreate extends ObsidianLetterFields {
  category: LetterCategory;
  category_other: string | null;
  category_code: string | null;
  case_id: string | null;
  direction: LetterDirection;
  issue_date: string;
  recipient: string;
  description: string;
}

type Result<T> = T | { error: string };

/** Pola tekstowe, daty i listy – wspólny zestaw prosty do sprawdzenia pętlą. Zwraca komunikat błędu albo null. */
function readTextFields(input: Record<string, unknown>, out: ObsidianLetterFields): string | null {
  for (const [field, max] of TEXT_FIELDS) {
    const v = optional(input[field], (x) => text(x, max));
    if (v === INVALID) return `Pole ${field}: do ${max} znaków.`;
    if (v !== undefined) out[field] = v;
  }
  return null;
}

function readDateFields(input: Record<string, unknown>, out: ObsidianLetterFields): string | null {
  for (const field of DATE_FIELDS) {
    const v = optional(input[field], (x) => (isValidDay(x) ? x : null));
    if (v === INVALID) return `Pole ${field}: nieprawidłowa data.`;
    if (v !== undefined) out[field] = v;
  }
  return null;
}

function readListFields(input: Record<string, unknown>, out: ObsidianLetterFields): string | null {
  for (const field of LIST_FIELDS) {
    const v = list(input[field]);
    if (v === INVALID)
      return `Pole ${field}: do ${MAX_OBSIDIAN_LIST_ITEMS} pozycji po ${MAX_OBSIDIAN_LIST_ITEM} znaków.`;
    if (v !== undefined && v !== null) out[field] = v;
  }
  return null;
}

function readSimpleFields(input: Record<string, unknown>, out: ObsidianLetterFields): string | null {
  for (const read of [readTextFields, readDateFields, readListFields]) {
    const error = read(input, out);
    if (error) return error;
  }
  return null;
}

/** Status i wariant terminu – oba zależą od słownika, nie od długości tekstu. */
function readStatusAndTerm(
  input: Record<string, unknown>,
  category: LetterCategory,
  out: ObsidianLetterFields
): string | null {
  if (input.status !== undefined) {
    if (!isStatus(input.status)) return "Nieznany status pisma.";
    out.status = input.status;
  }
  if (input.term_id === undefined) return null;
  if (input.term_id === null || input.term_id === "") {
    out.term_id = null;
    return null;
  }
  if (!responseTermsFor(category).some((t) => t.id === input.term_id)) {
    return "Nieznany wariant terminu dla tej kategorii.";
  }
  out.term_id = input.term_id as string;
  return null;
}

/** Data pisma, adresat i treść – każde z własnym komunikatem o błędzie. */
function readLetterHeader(input: Record<string, unknown>, out: ObsidianLetterFields): string | null {
  if (input.issue_date !== undefined) {
    if (!isValidDay(input.issue_date)) return "Nieprawidłowa data pisma.";
    out.issue_date = input.issue_date;
  }
  if (input.recipient !== undefined) {
    const r = text(input.recipient, MAX_OBSIDIAN_LETTER_RECIPIENT);
    if (!r) return `Adresat: od 1 do ${MAX_OBSIDIAN_LETTER_RECIPIENT} znaków.`;
    out.recipient = r;
  }
  if (input.description !== undefined) {
    if (typeof input.description !== "string" || input.description.trim().length > MAX_OBSIDIAN_LETTER_DESCRIPTION) {
      return `Treść: najwyżej ${MAX_OBSIDIAN_LETTER_DESCRIPTION} znaków.`;
    }
    out.description = input.description.trim();
  }
  return null;
}

/** Numer rejestracyjny (tylko dla wykroczeń drogowych) i termin odpowiedzi. */
function readPlateAndResponse(
  input: Record<string, unknown>,
  category: LetterCategory,
  out: ObsidianLetterFields
): string | null {
  const plate = optional(input.license_plate_number, (x) => text(x, 15));
  if (plate === INVALID) return "Nieprawidłowy numer rejestracyjny.";
  if (plate !== undefined) out.license_plate_number = category === "Wykroczenie drogowe" ? plate : null;

  if (input.response_date !== undefined) {
    const rd = optional(input.response_date, (x) => (isValidDay(x) ? x : null));
    if (rd === INVALID) return "Nieprawidłowy termin odpowiedzi.";
    out.response_date = rd ?? null;
  }
  return null;
}

/** Pola o własnych regułach: data pisma, adresat, treść, rejestracja i termin odpowiedzi. */
function readCoreFields(
  input: Record<string, unknown>,
  category: LetterCategory,
  out: ObsidianLetterFields
): string | null {
  return readLetterHeader(input, out) ?? readPlateAndResponse(input, category, out);
}

/** Pola wspólne dla dodania i zmiany; tylko te, które przyszły w żądaniu. */
function readFields(input: Record<string, unknown>, category: LetterCategory): Result<ObsidianLetterFields> {
  const out: ObsidianLetterFields = {};
  const error =
    readSimpleFields(input, out) ?? readStatusAndTerm(input, category, out) ?? readCoreFields(input, category, out);
  return error ? { error } : out;
}

/** Nowe pismo z wtyczki → dane do insertu (sygnaturę nadaje trigger compute_letter_signature). */
export function readLetterCreate(body: unknown, today: string): Result<ObsidianLetterCreate> {
  const input = (body ?? {}) as Record<string, unknown>;
  if (!isCategory(input.category)) return { error: "Nieznana kategoria pisma." };
  const category = input.category;

  let categoryOther: string | null = null;
  let categoryCode: string | null = null;
  if (category === "Inne") {
    categoryOther = text(input.category_other, MAX_OBSIDIAN_CATEGORY_OTHER);
    if (!categoryOther) return { error: `Kategoria „Inne” wymaga nazwy (do ${MAX_OBSIDIAN_CATEGORY_OTHER} znaków).` };
    const code = typeof input.category_code === "string" ? input.category_code.trim().toUpperCase() : "";
    if (!CATEGORY_CODE.test(code)) return { error: "Kod kategorii „Inne”: 1–3 wielkie litery lub cyfry." };
    categoryCode = code;
  }

  const caseId = input.case_id ?? null;
  if (caseId !== null && (typeof caseId !== "string" || !UUID.test(caseId))) return { error: "Nieprawidłowa sprawa." };
  const direction = input.direction ?? "out";
  if (direction !== "out" && direction !== "in") return { error: "Nieznany kierunek pisma." };

  const fields = readFields({ issue_date: today, description: "", ...input }, category);
  if ("error" in fields) return fields;
  if (!fields.recipient) return { error: `Adresat: od 1 do ${MAX_OBSIDIAN_LETTER_RECIPIENT} znaków.` };

  const issueDate = fields.issue_date as string;
  const responseDate =
    fields.response_date !== undefined && input.recompute !== true
      ? fields.response_date
      : direction === "in"
        ? null
        : suggestResponseDate(category, termStart(issueDate, fields.sent_date), fields.term_id ?? undefined);

  return {
    ...fields,
    category,
    category_other: categoryOther,
    category_code: categoryCode,
    case_id: caseId,
    direction,
    issue_date: issueDate,
    recipient: fields.recipient,
    description: fields.description ?? "",
    response_date: responseDate,
    license_plate_number: category === "Wykroczenie drogowe" ? (fields.license_plate_number ?? null) : null,
  };
}

/**
 * Zmiana pisma z wtyczki. `recompute: true` liczy termin od daty złożenia (albo pisma) po zmianie – używane przy
 * „Oznacz jako wysłane”. Kategorii i sygnatury nie zmieniamy (sygnatura jest nadawana raz, przy dodaniu).
 */
export function readLetterPatch(
  body: unknown,
  current: Pick<Letter, "category" | "issue_date" | "sent_date" | "term_id">
): Result<ObsidianLetterFields> {
  const input = (body ?? {}) as Record<string, unknown>;
  const patch = readFields(input, current.category);
  if ("error" in patch) return patch;

  if (input.recompute === true) {
    const issue = patch.issue_date ?? current.issue_date;
    const sent = patch.sent_date === undefined ? current.sent_date : patch.sent_date;
    const termId = patch.term_id === undefined ? current.term_id : patch.term_id;
    patch.response_date = suggestResponseDate(current.category, termStart(issue, sent), termId ?? undefined);
  }

  if (Object.keys(patch).length === 0) return { error: "Brak zmian." };
  return patch;
}

export type ObsidianLetterDto = Omit<Letter, "user_id" | "sequence_number" | "sequence_year" | "created_at"> & {
  attachments: Record<LetterFileKind, number>;
};

/** Wiersz letters + liczba załączników → odpowiedź dla wtyczki. */
export function toObsidianLetter(
  letter: Letter,
  attachments: readonly { letter_id: string; kind: LetterFileKind }[]
): ObsidianLetterDto {
  const counts: Record<LetterFileKind, number> = { letter: 0, response: 0 };
  for (const a of attachments) if (a.letter_id === letter.id) counts[a.kind] += 1;
  const { user_id: _u, sequence_number: _n, sequence_year: _y, created_at: _c, ...rest } = letter;
  return { ...rest, enclosures: letter.enclosures ?? [], copies_to: letter.copies_to ?? [], attachments: counts };
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Plik zaczyna się od nagłówka PDF. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length >= PDF_MAGIC.length && PDF_MAGIC.every((b, i) => bytes[i] === b);
}
