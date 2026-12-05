// lib/obsidianLetters.ts
//
// Pisma z Obsidiana (wtyczka „Zeszyt – pisma”) ↔ tabela letters. Czyste funkcje bez bazy: walidacja danych
// z wtyczki, wiersz do zapisu, termin odpowiedzi (art. 57 KPA) i odpowiedź API dla wtyczki.

import { LETTER_CATEGORIES, type Letter, type LetterCategory, type LetterFileKind } from "@/types/letters";
import { suggestResponseDate } from "@/lib/letterTerms";

const MAX_OBSIDIAN_LETTER_RECIPIENT = 500;
const MAX_OBSIDIAN_LETTER_DESCRIPTION = 5000;
const MAX_CATEGORY_OTHER = 100;
const MAX_PLATE = 15;
const MAX_PLACE = 200;
/** Kod kategorii „Inne” – jak w formularzu pism (maks. 3 znaki). */
const CATEGORY_CODE = /^[\p{Lu}\d]{1,3}$/u;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** RRRR-MM-DD istniejącej daty. */
export function isValidDay(v: unknown): v is string {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}

const isCategory = (v: unknown): v is LetterCategory =>
  typeof v === "string" && (LETTER_CATEGORIES as readonly string[]).includes(v);

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replaceAll("\r\n", "\n").trim();
  return t.length > 0 && t.length <= max ? t : null;
};

/** Znacznik błędnej wartości (odrębny od każdego stringa). */
const INVALID: unique symbol = Symbol("invalid");

/** Pole opcjonalne: undefined – nie zmieniaj, null – wyczyść, wartość – ustaw; INVALID – błąd. */
function optional<T>(v: unknown, read: (x: unknown) => T | null): T | null | undefined | typeof INVALID {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const r = read(v);
  return r === null ? INVALID : r;
}

export interface ObsidianLetterCreate {
  category: LetterCategory;
  category_other: string | null;
  category_code: string | null;
  issue_date: string;
  response_date: string | null;
  recipient: string;
  description: string;
  license_plate_number: string | null;
  incident_date: string | null;
  incident_place: string | null;
}

export type ObsidianLetterPatch = Partial<
  Pick<
    ObsidianLetterCreate,
    | "issue_date"
    | "response_date"
    | "recipient"
    | "description"
    | "license_plate_number"
    | "incident_date"
    | "incident_place"
  >
>;

type Result<T> = T | { error: string };

/** Termin odpowiedzi: jawny z wtyczki, albo wyliczony z kategorii i daty złożenia (wariant termId). */
function responseDateFrom(
  input: Record<string, unknown>,
  category: LetterCategory,
  issueDate: string
): string | null | typeof INVALID {
  const explicit = optional(input.response_date, (x) => (isValidDay(x) ? x : null));
  if (explicit === INVALID) return INVALID;
  if (explicit !== undefined && input.recompute !== true) return explicit;
  const termId = typeof input.term_id === "string" ? input.term_id : undefined;
  return suggestResponseDate(category, issueDate, termId);
}

/** Nowe pismo z wtyczki → dane do insertu (sygnaturę nadaje trigger compute_letter_signature). */
export function readLetterCreate(body: unknown, today: string): Result<ObsidianLetterCreate> {
  const input = (body ?? {}) as Record<string, unknown>;
  if (!isCategory(input.category)) return { error: "Nieznana kategoria pisma." };
  const category = input.category;

  let categoryOther: string | null = null;
  let categoryCode: string | null = null;
  if (category === "Inne") {
    categoryOther = text(input.category_other, MAX_CATEGORY_OTHER);
    if (!categoryOther) return { error: `Kategoria „Inne” wymaga nazwy (do ${MAX_CATEGORY_OTHER} znaków).` };
    const code = typeof input.category_code === "string" ? input.category_code.trim().toUpperCase() : "";
    if (!CATEGORY_CODE.test(code)) return { error: "Kod kategorii „Inne”: 1–3 wielkie litery lub cyfry." };
    categoryCode = code;
  }

  const issueDate = input.issue_date === undefined ? today : input.issue_date;
  if (!isValidDay(issueDate)) return { error: "Nieprawidłowa data pisma." };

  const recipient = text(input.recipient, MAX_OBSIDIAN_LETTER_RECIPIENT);
  if (!recipient) return { error: `Adresat: od 1 do ${MAX_OBSIDIAN_LETTER_RECIPIENT} znaków.` };
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length > MAX_OBSIDIAN_LETTER_DESCRIPTION) {
    return { error: `Opis: najwyżej ${MAX_OBSIDIAN_LETTER_DESCRIPTION} znaków.` };
  }

  const responseDate = responseDateFrom(input, category, issueDate);
  if (responseDate === INVALID) return { error: "Nieprawidłowy termin odpowiedzi." };

  const plate = optional(input.license_plate_number, (x) => text(x, MAX_PLATE));
  const incidentDate = optional(input.incident_date, (x) => (isValidDay(x) ? x : null));
  const incidentPlace = optional(input.incident_place, (x) => text(x, MAX_PLACE));
  if (plate === INVALID || incidentDate === INVALID || incidentPlace === INVALID) {
    return { error: "Nieprawidłowe dane zdarzenia." };
  }

  return {
    category,
    category_other: categoryOther,
    category_code: categoryCode,
    issue_date: issueDate,
    response_date: responseDate,
    recipient,
    description,
    license_plate_number: category === "Wykroczenie drogowe" ? (plate ?? null) : null,
    incident_date: incidentDate ?? null,
    incident_place: incidentPlace ?? null,
  };
}

/**
 * Zmiana pisma z wtyczki. `recompute: true` liczy termin od nowej (albo zapisanej) daty złożenia – używane przy
 * „Oznacz jako wysłane”. Kategorii i sygnatury nie zmieniamy (sygnatura jest nadawana raz, przy dodaniu).
 */
export function readLetterPatch(
  body: unknown,
  current: Pick<Letter, "category" | "issue_date">
): Result<ObsidianLetterPatch> {
  const input = (body ?? {}) as Record<string, unknown>;
  const patch: ObsidianLetterPatch = {};

  if (input.issue_date !== undefined) {
    if (!isValidDay(input.issue_date)) return { error: "Nieprawidłowa data pisma." };
    patch.issue_date = input.issue_date;
  }
  if (input.recipient !== undefined) {
    const r = text(input.recipient, MAX_OBSIDIAN_LETTER_RECIPIENT);
    if (!r) return { error: `Adresat: od 1 do ${MAX_OBSIDIAN_LETTER_RECIPIENT} znaków.` };
    patch.recipient = r;
  }
  if (input.description !== undefined) {
    if (typeof input.description !== "string" || input.description.trim().length > MAX_OBSIDIAN_LETTER_DESCRIPTION) {
      return { error: `Opis: najwyżej ${MAX_OBSIDIAN_LETTER_DESCRIPTION} znaków.` };
    }
    patch.description = input.description.trim();
  }
  const plate = optional(input.license_plate_number, (x) => text(x, MAX_PLATE));
  const incidentDate = optional(input.incident_date, (x) => (isValidDay(x) ? x : null));
  const incidentPlace = optional(input.incident_place, (x) => text(x, MAX_PLACE));
  if (plate === INVALID || incidentDate === INVALID || incidentPlace === INVALID) {
    return { error: "Nieprawidłowe dane zdarzenia." };
  }
  if (plate !== undefined && current.category === "Wykroczenie drogowe") patch.license_plate_number = plate;
  if (incidentDate !== undefined) patch.incident_date = incidentDate;
  if (incidentPlace !== undefined) patch.incident_place = incidentPlace;

  if (input.response_date !== undefined || input.recompute === true) {
    const rd = responseDateFrom(input, current.category, patch.issue_date ?? current.issue_date);
    if (rd === INVALID) return { error: "Nieprawidłowy termin odpowiedzi." };
    patch.response_date = rd;
  }

  if (Object.keys(patch).length === 0) return { error: "Brak zmian." };
  return patch;
}

export interface ObsidianLetterDto {
  id: string;
  category: LetterCategory;
  category_other: string | null;
  signature: string;
  issue_date: string;
  response_date: string | null;
  recipient: string;
  description: string;
  license_plate_number: string | null;
  incident_date: string | null;
  incident_place: string | null;
  updated_at: string;
  attachments: Record<LetterFileKind, number>;
}

/** Wiersz letters + liczba załączników → odpowiedź dla wtyczki. */
export function toObsidianLetter(
  letter: Letter,
  attachments: readonly { letter_id: string; kind: LetterFileKind }[]
): ObsidianLetterDto {
  const counts: Record<LetterFileKind, number> = { letter: 0, response: 0 };
  for (const a of attachments) if (a.letter_id === letter.id) counts[a.kind] += 1;
  return {
    id: letter.id,
    category: letter.category,
    category_other: letter.category_other,
    signature: letter.signature,
    issue_date: letter.issue_date,
    response_date: letter.response_date,
    recipient: letter.recipient,
    description: letter.description,
    license_plate_number: letter.license_plate_number,
    incident_date: letter.incident_date,
    incident_place: letter.incident_place,
    updated_at: letter.updated_at,
    attachments: counts,
  };
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Plik zaczyna się od nagłówka PDF. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length >= PDF_MAGIC.length && PDF_MAGIC.every((b, i) => bytes[i] === b);
}
