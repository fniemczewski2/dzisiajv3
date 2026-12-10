// lib/mail/reply.ts
//
// Budowa odpowiedzi w formacie RFC 5322 (MIME, UTF-8) i kodowanie dla Gmail API.
// Odpowiedź jest tylko przygotowywana; wysyła ją klient po zatwierdzeniu przez użytkownika.

import { trimChars } from "@/lib/text";

const HEADER_UNSAFE = /[\r\n]/;

export interface ReplyInput {
  from: string;
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string | null;
  references?: string | null;
}

function assertHeaderSafe(value: string): void {
  if (HEADER_UNSAFE.test(value)) throw new Error("Nieprawidłowy znak w nagłówku wiadomości.");
}

/** Kodowanie RFC 2047 dla nagłówków z polskimi znakami. */
export function encodeHeaderValue(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${utf8ToBase64(value)}?=`;
}

export function utf8ToBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const b of bytes) binary += String.fromCodePoint(b);
  return btoa(binary);
}

/** base64url (bez paddingu) – format wymagany przez Gmail API w polu `raw`. */
export function toBase64Url(value: string): string {
  return trimChars(utf8ToBase64(value).replaceAll("+", "-").replaceAll("/", "_"), "=", "end");
}

export interface MessageInput {
  from: string;
  to: string;
  subject: string;
  body: string;
  /** Wersja HTML (np. z pikselem śledzącym); brak – wiadomość zostaje czystym tekstem. */
  html?: string | null;
}

/** Granica części multipart – losowa, żeby nie mogła wystąpić w treści. */
function boundary(): string {
  return `dzisiaj-${crypto.randomUUID()}`;
}

const base64Lines = (value: string) => utf8ToBase64(value).replace(/(.{76})/g, "$1\r\n");

/**
 * Treść jako multipart/alternative: tekst dla klientów bez HTML, HTML dla pozostałych.
 * Kolejność części jest istotna – klient wybiera ostatnią, którą potrafi wyświetlić.
 */
function alternativeBody(text: string, html: string, mark: string): { contentType: string; body: string } {
  return {
    contentType: `multipart/alternative; boundary="${mark}"`,
    body: [
      `--${mark}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(text),
      `--${mark}`,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(html),
      `--${mark}--`,
      "",
    ].join("\r\n"),
  };
}

/** Nowa wiadomość (nie odpowiedź): bez „Re:” i nagłówków wątku. */
export function buildMessageMime(input: MessageInput): string {
  for (const v of [input.from, input.to, input.subject]) assertHeaderSafe(v);
  const headers = [
    `From: ${input.from}`,
    `To: ${input.to}`,
    `Subject: ${encodeHeaderValue(input.subject.trim())}`,
    "MIME-Version: 1.0",
  ];
  if (input.html) {
    const part = alternativeBody(input.body, input.html, boundary());
    headers.push(`Content-Type: ${part.contentType}`);
    return `${headers.join("\r\n")}\r\n\r\n${part.body}`;
  }
  headers.push('Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64");
  return `${headers.join("\r\n")}\r\n\r\n${base64Lines(input.body)}`;
}

export function buildReplyMime(input: ReplyInput): string {
  for (const v of [input.from, input.to, input.subject, input.inReplyTo ?? "", input.references ?? ""]) {
    assertHeaderSafe(v);
  }
  const subject = input.subject.trim();
  const replySubject = /^re:/i.test(subject) ? subject : `Re: ${subject}`;

  const headers = [
    `From: ${input.from}`,
    `To: ${input.to}`,
    `Subject: ${encodeHeaderValue(replySubject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
  ];
  if (input.inReplyTo) headers.push(`In-Reply-To: ${input.inReplyTo}`);
  if (input.references || input.inReplyTo) {
    headers.push(`References: ${[input.references, input.inReplyTo].filter(Boolean).join(" ")}`);
  }

  const encodedBody = utf8ToBase64(input.body).replace(/(.{76})/g, "$1\r\n");
  return `${headers.join("\r\n")}\r\n\r\n${encodedBody}`;
}
