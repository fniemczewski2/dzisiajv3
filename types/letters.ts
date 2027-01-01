// types/letters.ts

export const LETTER_CATEGORIES = [
  "UDIP",
  "Wniosek",
  "Skarga",
  "Wykroczenie drogowe",
  "Wykroczenie",
  "Przestępstwo",
  "Inne",
] as const;

export type LetterCategory = (typeof LETTER_CATEGORIES)[number];

export const CATEGORY_CODE_MAP: Record<Exclude<LetterCategory, "Inne">, string> = {
  UDIP: "U",
  Wniosek: "A",
  Skarga: "S",
  "Wykroczenie drogowe": "RD",
  Wykroczenie: "W",
  Przestępstwo: "K",
};

/** Jednostka terminu: dni (art. 57 § 1 KPA), tygodnie (§ 2), miesiące (§ 3). */
export type TermUnit = "days" | "weeks" | "months";

export interface ResponseTerm {
  id: string;
  count: number;
  unit: TermUnit;
  /** Podstawa prawna i warunek zastosowania – pokazywane pod polem terminu. */
  basis: string;
}

/**
 * Ustawowe terminy odpowiedzi liczone od dnia złożenia pisma (doręczenia organowi). Pierwszy wariant jest
 * domyślny; kolejne – gdy organ przedłużył termin albo sprawa ma inny charakter. Wykroczenia: termin dotyczy
 * czynności wyjaśniających i biegnie od ich wszczęcia, więc data jest szacunkiem.
 */
export const RESPONSE_TERMS: Record<Exclude<LetterCategory, "Inne">, readonly ResponseTerm[]> = {
  UDIP: [
    { id: "udip-14d", count: 14, unit: "days", basis: "art. 13 ust. 1 ustawy o dostępie do informacji publicznej" },
    {
      id: "udip-2m",
      count: 2,
      unit: "months",
      basis: "art. 13 ust. 2 ustawy o dostępie do informacji publicznej – po zawiadomieniu o przedłużeniu",
    },
  ],
  Wniosek: [
    { id: "kpa-244", count: 1, unit: "months", basis: "art. 244 § 1 w zw. z art. 237 § 1 KPA (wniosek, dział VIII)" },
    {
      id: "kpa-35-1m",
      count: 1,
      unit: "months",
      basis: "art. 35 § 3 KPA – sprawa wymagająca postępowania wyjaśniającego",
    },
    { id: "kpa-35-2m", count: 2, unit: "months", basis: "art. 35 § 3 KPA – sprawa szczególnie skomplikowana" },
  ],
  Skarga: [{ id: "kpa-237", count: 1, unit: "months", basis: "art. 237 § 1 KPA" }],
  "Wykroczenie drogowe": [
    { id: "kpsw-54", count: 1, unit: "months", basis: "art. 54 § 1 KPSW – czynności wyjaśniające (od ich wszczęcia)" },
  ],
  Wykroczenie: [
    { id: "kpsw-54", count: 1, unit: "months", basis: "art. 54 § 1 KPSW – czynności wyjaśniające (od ich wszczęcia)" },
  ],
  Przestępstwo: [
    {
      id: "kpk-306",
      count: 6,
      unit: "weeks",
      basis: "art. 306 § 3 KPK – po tym terminie przysługuje zażalenie na bezczynność",
    },
  ],
};

/** Etapy pisma – te same co pole `status` w notatkach Obsidiana (wtyczka „Zeszyt – pisma”). */
export const LETTER_STATUSES = ["szkic", "wysłane", "odpowiedź", "zamknięte"] as const;
export type LetterStatus = (typeof LETTER_STATUSES)[number];

/** Sposób złożenia pisma (pole `kanal` w Obsidianie). */
export const LETTER_CHANNELS = ["e-Doręczenia", "ePUAP", "e-mail", "poczta", "osobiście"] as const;

/** Kierunek: wychodzące (od użytkownika) albo przychodzące (do użytkownika). */
export type LetterDirection = "out" | "in";

/** Sprawa: nosi sygnaturę, pisma w jej ramach mają numer kolejny. */
export interface LetterCase {
  id: string;
  user_id: string;
  category: LetterCategory;
  category_other: string | null;
  category_code: string | null;
  sequence_number: number;
  sequence_year: number;
  signature: string;
  recipient: string;
  title: string | null;
  status: LetterStatus;
  /** Sygnatury nadane przez organy. */
  external_refs?: string[];
  /** Wątki Gmaila przypisane do sprawy. */
  gmail_thread_ids?: string[];
  created_at: string;
  updated_at: string;
}

export interface Letter {
  id: string;
  user_id: string;
  /** Sprawa, do której należy pismo; null – pismo sprzed wprowadzenia spraw. */
  case_id: string | null;
  /** Numer pisma w sprawie (1 = pierwsze, bez przyrostka w sygnaturze). */
  case_item_number: number | null;
  direction?: LetterDirection;
  /** Wiadomość Gmaila, z której powstał wpis. */
  gmail_message_id?: string | null;

  category: LetterCategory;
  category_other: string | null;
  category_code: string;

  sequence_number: number;
  sequence_year: number;
  signature: string;

  /** Data pisma (z niej sygnatura). */
  issue_date: string;
  /** Data złożenia (wysłania) – od niej liczy się termin; brak → od issue_date. */
  sent_date: string | null;
  response_date: string | null;
  response_received_date: string | null;
  /** Wariant terminu z RESPONSE_TERMS (np. „udip-2m”); null – domyślny. */
  term_id: string | null;
  status: LetterStatus;

  recipient: string;
  sender: string | null;
  title: string | null;
  subtitle: string | null;
  case_number: string | null;
  issue_place: string | null;
  channel: string | null;
  description: string;
  enclosures: string[];
  copies_to: string[];

  license_plate_number: string | null;
  incident_date: string | null;
  incident_place: string | null;

  created_at: string;
  updated_at: string;
}

/** Pola edytowalne wspólne dla formularza, edycji i API Obsidiana. */
export type LetterDetails = {
  sent_date?: string | null;
  response_received_date?: string | null;
  term_id?: string | null;
  status?: LetterStatus;
  sender?: string | null;
  title?: string | null;
  subtitle?: string | null;
  case_number?: string | null;
  issue_place?: string | null;
  channel?: string | null;
  enclosures?: string[];
  copies_to?: string[];
};

export type LetterInsert = LetterDetails & {
  /** Sprawa, do której trafia pismo; brak – pismo zakłada własną sprawę. */
  case_id?: string | null;
  direction?: LetterDirection;
  category: LetterCategory;
  category_other?: string | null;
  category_code?: string;
  issue_date: string;
  response_date?: string | null;
  recipient: string;
  description: string;
  license_plate_number?: string | null;
  incident_date?: string | null;
  incident_place?: string | null;
};

export type LetterUpdate = LetterDetails &
  Partial<{
    issue_date: string;
    response_date: string | null;
    recipient: string;
    description: string;
    license_plate_number: string | null;
    incident_date: string | null;
    incident_place: string | null;
  }>;

export type LetterFileKind = "letter" | "response";

export interface LetterAttachment {
  id: string;
  letter_id: string;
  user_id: string;
  kind: LetterFileKind;
  storage_path: string;
  file_name: string;
  size_bytes: number;
  created_at: string;
}
