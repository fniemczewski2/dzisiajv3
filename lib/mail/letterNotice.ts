// lib/mail/letterNotice.ts
//
// Odpowiedź wysyłana przez bramkę do nadawcy wiadomości dosłanej na adres pism (s-…).
// Mówi, co stało się z plikami, i nigdy nie cytuje treści sprawy – wiadomość wraca do nadawcy,
// którym bywa organ, a nie użytkownik.

import type { LetterImportOutcome } from "@/lib/server/letterInbound";

/** Odmiana rzeczownika „plik” po liczbie (1 plik, 2–4 pliki, 5+ plików). */
function plural(count: number): string {
  if (count === 1) return "plik";
  return count < 5 ? "pliki" : "plików";
}

export function letterNoticeSubject(outcome: LetterImportOutcome): string {
  return outcome.status === "filed" ? "Dołączono do sprawy" : "Nie dołączono do sprawy";
}

export function letterNoticeBody(outcome: LetterImportOutcome, subject: string): string {
  const head = `Wiadomość o temacie „${subject}”.`;
  switch (outcome.status) {
    case "filed":
      return `${head}\n\nDołączono ${outcome.attachments} ${plural(outcome.attachments)} do sprawy ${outcome.signature}.`;
    case "no-signature":
      return `${head}\n\nW temacie nie znaleziono sygnatury sprawy (format: 1.12.2026.U). Pliki nie zostały dołączone.`;
    case "unknown-case":
      return `${head}\n\nNie ma sprawy o sygnaturze ${outcome.signature}. Pliki nie zostały dołączone.`;
    case "no-attachments":
      return `${head}\n\nWiadomość nie zawierała plików PDF. Sprawa ${outcome.signature} pozostaje bez zmian.`;
    case "limit":
      return `${head}\n\nSprawa ${outcome.signature}: dołączono ${outcome.attachments} ${plural(outcome.attachments)}, pozostałe pominięto – osiągnięto limit plików odpowiedzi.`;
    case "sender-rejected":
      return `${head}\n\nAdres nie przyjmuje poczty od tego nadawcy.`;
  }
}
