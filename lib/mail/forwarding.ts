// lib/mail/forwarding.ts
//
// Wariant A (bez dostępu do skrzynki): każde konto dostaje unikalny adres, na który
// użytkownik ustawia przekierowanie. Token jest losowy; w bazie przechowujemy wyłącznie jego skrót.

import { MAX_FORWARDING_ADDRESSES } from "@/config/limits";

/**
 * Rodzaj adresu: poczta do bufora (p-…), bilety kolejowe (b-…, lib/server/ticketInbound.ts)
 * albo pisma dosyłane do sprawy (s-…, sygnatura w temacie wiadomości).
 */
export type ForwardingKind = "mail" | "tickets" | "letters";

const LOCAL_PREFIX: Readonly<Record<ForwardingKind, string>> = { mail: "p-", tickets: "b-", letters: "s-" };

/** Odwrotność LOCAL_PREFIX: litera adresu → rodzaj. */
const KIND_OF_PREFIX: Readonly<Record<string, ForwardingKind>> = { p: "mail", b: "tickets", s: "letters" };

export function isForwardingKind(value: unknown): value is ForwardingKind {
  return value === "mail" || value === "tickets" || value === "letters";
}

export function createForwardingToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function forwardingAddress(token: string, domain: string, kind: ForwardingKind = "mail"): string {
  return `${LOCAL_PREFIX[kind]}${token}@${domain}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * Mail weryfikacyjny przekazywania (Gmail: nadawca forwarding-noreply@google.com, temat „… Forwarding Confirmation”
 * lub polski odpowiednik). Po nim adres biletów zamyka bufor Poczty dla wiadomości bez biletu.
 */
export function isForwardingConfirmation(message: { from: string; subject: string }): boolean {
  if (/forwarding-noreply@google\.com/i.test(message.from)) return true;
  return /forwarding confirmation|potwierdzenie przekazywania|przekazywanie poczty/i.test(message.subject);
}

/** Rodzaj i token adresu odbiorcy (p-… lub b-…); null – adres spoza domeny lub w złym formacie. */
export function parseForwardingRecipient(
  recipient: string,
  domain: string
): { kind: ForwardingKind; token: string } | null {
  const re = new RegExp(`^([pbs])-([a-f0-9]{32})@${escapeRegExp(domain)}$`, "i");
  const match = re.exec(recipient.trim());
  if (!match) return null;
  const kind = KIND_OF_PREFIX[match[1].toLowerCase()];
  if (!kind) return null;
  return { kind, token: match[2].toLowerCase() };
}

/** Skrót tokenu do zapisu w bazie (SHA-256, hex). */
export async function hashForwardingToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function planForwardingCreate(activeCount: number): { ok: true } | { ok: false; reason: "limit" } {
  return activeCount >= MAX_FORWARDING_ADDRESSES ? { ok: false, reason: "limit" } : { ok: true };
}
