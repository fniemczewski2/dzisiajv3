// lib/transactionNames.ts
//
// Upraszczanie nazw transakcji – jedno miejsce dla importu CSV z banku i dla Apple Pay (Skróty iOS).
// Kolejność: nazwa ze słownika sprzedawców → usunięcie formułek banku → skrócenie długich opisów przelewów.

import { BOILERPLATE_REGEXES, DESCRIPTION_MAPPINGS } from "@/config/constants";

/** Dłuższe nazwy nie mieszczą się na liście i w podsumowaniach, a reszta opisu nic nie wnosi. */
export const MAX_TRANSACTION_NAME = 60;
const UNKNOWN_TRANSACTION_NAME = "Płatność niezidentyfikowana";

/** Znaki interpunkcyjne ucinane z końca nazwy. Pętla zamiast wyrażenia `[,;:–-]+$`, które skanuje tekst wielokrotnie. */
const TRAILING_PUNCTUATION = new Set([",", ";", ":", "–", "-"]);

function trimTrailingPunctuation(text: string): string {
  let end = text.length;
  while (end > 0 && TRAILING_PUNCTUATION.has(text[end - 1])) end--;
  return text.slice(0, end).trim();
}

/** Od tego słowa zaczyna się tytuł przelewu – sam odbiorca wystarczy do rozpoznania wydatku. */
const TITLE_MARKERS = [/\bTYTU[ŁL]EM\b/i, /\bTYT\.\s/i, /\bNR REF\b/i, /\bREF\.\s/i];

function dictionaryName(descUpper: string): string | null {
  const mapped = DESCRIPTION_MAPPINGS.find((m) =>
    m.match.some((key) => {
      if (m.exactWord) return new RegExp(String.raw`\b${key}\b`).test(descUpper);
      return descUpper.includes(key);
    })
  );
  return mapped?.name ?? null;
}

function stripBoilerplate(raw: string): string {
  let desc = raw;
  for (const regex of BOILERPLATE_REGEXES) desc = desc.replaceAll(regex, "");
  return desc.replaceAll(/\s+/g, " ").trim();
}

/** Tytuł przelewu odcinamy – zostaje odbiorca. */
function dropTransferTitle(text: string): string {
  let out = text;
  for (const marker of TITLE_MARKERS) {
    const found = marker.exec(out);
    if (found && found.index > 0) out = out.slice(0, found.index).trim();
  }
  return trimTrailingPunctuation(out);
}

/** Skracanie po granicy słowa; wielokropek sygnalizuje, że opis był dłuższy. */
export function shortenName(text: string, maxLength: number = MAX_TRANSACTION_NAME): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - 1);
  const space = cut.lastIndexOf(" ");
  const base = space > maxLength / 2 ? cut.slice(0, space) : cut;
  return `${trimTrailingPunctuation(base)}…`;
}

/**
 * Nazwa transakcji do zapisania. Te same zasady dla CSV z banku i dla Apple Pay,
 * żeby ta sama płatność miała w obu źródłach identyczny opis (grupowanie w `merchantKey`).
 */
export function simplifyTransactionName(raw: string, maxLength: number = MAX_TRANSACTION_NAME): string {
  const trimmed = raw.replaceAll(/\s+/g, " ").trim();
  if (!trimmed) return UNKNOWN_TRANSACTION_NAME;

  const fromDictionary = dictionaryName(trimmed.toUpperCase());
  if (fromDictionary) return fromDictionary;

  const cleaned = dropTransferTitle(stripBoilerplate(trimmed));
  if (!cleaned) return UNKNOWN_TRANSACTION_NAME;
  return shortenName(cleaned, maxLength);
}
