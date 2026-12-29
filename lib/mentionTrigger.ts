// lib/mentionTrigger.ts
//
// Wykrywanie wpisywanego powiązania przed kursorem (@ ! $ #) i wstawianie wybranej podpowiedzi.

import { MENTION_SIGILS, type MentionKind } from "@/lib/mentions";

const TRIGGER_RE = /(?<![\p{L}\p{N}_])([@!$#])(\p{L}[\p{L}\p{N}_-]*)?$/u;

export interface MentionTrigger {
  kind: MentionKind;
  /** Tekst za znakiem (może być pusty). */
  query: string;
  /** Pozycja znaku w tekście. */
  start: number;
}

export function findTrigger(text: string, caret: number): MentionTrigger | null {
  const match = TRIGGER_RE.exec(text.slice(0, caret));
  if (!match) return null;
  return { kind: MENTION_SIGILS[match[1]], query: match[2] ?? "", start: match.index };
}

/** Zastępuje wpisany fragment tokenem i dodaje spację; zwraca tekst i nową pozycję kursora. */
export function applySuggestion(
  text: string,
  trigger: MentionTrigger,
  caret: number,
  token: string
): { value: string; caret: number } {
  const head = `${text.slice(0, trigger.start + 1)}${token}`;
  const tail = text.slice(caret);
  const gap = /^\s/.test(tail) ? "" : " ";
  return { value: `${head}${gap}${tail}`, caret: head.length + 1 };
}
