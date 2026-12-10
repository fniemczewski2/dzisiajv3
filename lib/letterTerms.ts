// lib/letterTerms.ts
//
// Terminy odpowiedzi na pisma: warianty z RESPONSE_TERMS i data końca terminu wg art. 57 KPA (lib/legalDeadlines.ts).
// Wspólne dla formularza pism i API Obsidiana (bez zależności od Reacta).

import { RESPONSE_TERMS, type LetterCategory } from "@/types/letters";
import { termEnd } from "@/lib/legalDeadlines";

/** Warianty terminu dla kategorii (pusta lista dla „Inne”). */
export function responseTermsFor(category: LetterCategory) {
  return category === "Inne" ? [] : RESPONSE_TERMS[category];
}

/**
 * Proponowany termin odpowiedzi: od dnia złożenia pisma, według art. 57 KPA (lib/legalDeadlines.ts).
 * `termId` wybiera wariant (np. przedłużenie z art. 13 ust. 2 UDIP); brak – wariant domyślny.
 */
export function suggestResponseDate(category: LetterCategory, issueDate: string, termId?: string): string | null {
  const terms = responseTermsFor(category);
  const term = terms.find((t) => t.id === termId) ?? terms[0];
  return term ? termEnd(issueDate, term.count, term.unit) : null;
}

/** Początek biegu terminu: data złożenia (wysłania), a gdy jej brak – data pisma. */
export function termStart(issueDate: string, sentDate?: string | null): string {
  return sentDate || issueDate;
}
