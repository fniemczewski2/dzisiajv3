// pages/api/mail/inbound.ts
//
// Odbiór wiadomości przekierowanej z bramki poczty (wariant A). Dostęp chroniony sekretem nagłówka.
// Adres odbiorcy wskazuje konto; treść trafia do bufora szyfrowanego z czasem wygaśnięcia.
// Adres pism (s-…): sygnatura sprawy z tematu → PDF-y jako odpowiedź do ostatniego pisma w sprawie
// (lib/server/letterInbound.ts); treść zostaje w buforze Poczty. Nadawca spoza listy dozwolonych jest pomijany.
// Adres biletów (b-…): PDF z wiadomości → wpisy w „Pociągach” (lib/server/ticketInbound.ts), bez zapisu treści.
// Wiadomość bez rozpoznanego biletu (np. kod weryfikacyjny przekazywania w Gmailu) trafia do bufora Poczty
// („Przekierowane”, 72 h). Odpowiedź o wyniku wraca w polu `notice` – bramka wysyła ją jako reply
// z adresu biletów do autora przekierowania (docs/mail-gateway/worker.js). Nigdy nie odrzucamy wiadomości:
// zwrot SMTP kończył się komunikatem od mailer-daemona i utratą biletu.

import { MAIL_INBOX_RETENTION_HOURS } from "@/config/limits";
import type { NextApiRequest, NextApiResponse } from "next";
import { serverEnv } from "@/config/env";
import { allowMethods } from "@/lib/server/apiGuards";
import { clientIp, enforceRateLimit } from "@/lib/server/rateLimit";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { isInboundAuthorized } from "@/lib/server/inboundAuth";
import { encryptToken } from "@/lib/server/tokenCrypto";
import { hashForwardingToken, isForwardingConfirmation, parseForwardingRecipient } from "@/lib/mail/forwarding";
import { parseInboundPayload, type InboundMessage } from "@/lib/mail/inbound";
import { importTicketMail } from "@/lib/server/ticketInbound";
import { importLetterMail } from "@/lib/server/letterInbound";
import { letterNoticeBody, letterNoticeSubject } from "@/lib/mail/letterNotice";
import { ticketNoticeBody, ticketNoticeSubject, type TicketNotice } from "@/lib/mail/ticketNotice";

/** Wiadomość z biletami w PDF (base64) jest większa niż domyślny limit 1 MB; Vercel przyjmuje do 4,5 MB. */
export const config = { api: { bodyParser: { sizeLimit: "4mb" } }, maxDuration: 30 };

type Admin = ReturnType<typeof supabaseAdmin>;
type Address = { id: string; user_id: string; buffer_closed_at: string | null; allowed_senders?: unknown };

/** Adres przekierowania po tokenie odbiorcy; null – adres nieznany albo odwołany. */
async function findAddress(admin: Admin, kind: string, token: string): Promise<Address | null> {
  const { data } = await admin
    .from("mail_forwarding_addresses")
    .select("id, user_id, buffer_closed_at, allowed_senders")
    .eq("token_hash", await hashForwardingToken(token))
    .eq("kind", kind)
    .is("revoked_at", null)
    .maybeSingle();
  return (data as Address | null) ?? null;
}

/** Adres pism (s-…): pliki do sprawy, treść do bufora. */
async function handleLetters(
  admin: Admin,
  address: Address,
  message: InboundMessage,
  res: NextApiResponse
): Promise<void> {
  const senders = Array.isArray(address.allowed_senders) ? (address.allowed_senders as string[]) : [];
  const outcome = await importLetterMail(admin, address.user_id, message, senders);
  // Nadawca spoza listy nie trafia nawet do bufora – inaczej lista nie chroniłaby przed zalewem poczty.
  if (outcome.status === "sender-rejected") {
    res.status(202).json({ status: outcome.status });
    return;
  }
  const buffered = await bufferMessage(admin, address, message);
  res.status(202).json({
    status: outcome.status,
    attachments: outcome.status === "filed" || outcome.status === "limit" ? outcome.attachments : 0,
    buffered,
    notice: { subject: letterNoticeSubject(outcome), body: letterNoticeBody(outcome, message.subject) },
  });
}

/** Import biletów; zwraca odpowiedź dla bramki albo null, gdy wiadomość ma trafić do bufora. */
async function importTickets(
  admin: Admin,
  address: Address,
  message: InboundMessage
): Promise<{ payload: Record<string, unknown> } | { notice: { subject: string; body: string } | null }> {
  try {
    const result = await importTicketMail(admin, address.user_id, message);
    const notice = noticeFor({ ok: true, result }, message.subject);
    if (result.added > 0 || result.duplicates > 0) {
      // Bilet dotarł – przekazywanie działa, bufor nie jest już potrzebny.
      if (!address.buffer_closed_at) await closeTicketBuffer(admin, address.id);
      const { addedRows: _rows, ...summary } = result;
      return { payload: { ...summary, notice } };
    }
    // Nierozpoznany bilet: wiadomość zostaje w buforze Poczty, a autor dostaje odpowiedź ze szczegółami.
    return { notice };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "nieznany błąd";
    console.error("[mail/inbound] bilety:", reason);
    return { notice: noticeFor({ ok: false, reason }, message.subject) };
  }
}

/** Zapytanie od bramki pocztowej: sekret, limit i konfiguracja domeny. Zwraca domenę albo null (odpowiedź już wysłana). */
async function authorizeInbound(req: NextApiRequest, res: NextApiResponse): Promise<string | null> {
  const provided = req.headers["x-mail-inbound-secret"];
  if (!isInboundAuthorized(serverEnv.mailInboundSecret, typeof provided === "string" ? provided : undefined)) {
    res.status(401).json({ error: "Brak autoryzacji." });
    return null;
  }
  if (!(await enforceRateLimit(res, "mailInbound", clientIp(req)))) return null;

  const domain = serverEnv.mailForwardingDomain;
  if (!domain) {
    res.status(503).json({ error: "Przekierowania nie są skonfigurowane." });
    return null;
  }
  return domain;
}

/** Bilety: import odcinków, bufor wiadomości i powiadomienie. */
async function handleTickets(
  admin: ReturnType<typeof supabaseAdmin>,
  address: Awaited<ReturnType<typeof findAddress>>,
  message: InboundMessage,
  res: NextApiResponse
) {
  if (!address) return res.status(404).json({ error: "Nieznany adres." });

  const outcome = await importTickets(admin, address, message);
  if ("payload" in outcome) return res.status(202).json(outcome.payload);

  const stored = await bufferMessage(admin, address, message);
  if (!stored) return res.status(500).json({ error: "Nie udało się zapisać wiadomości." });

  const confirmation = isForwardingConfirmation(message);
  if (confirmation) await closeTicketBuffer(admin, address.id);
  // Maila weryfikacyjnego Gmaila nie komentujemy – odpowiedź trafiłaby do robota Google.
  return res.status(202).json({
    added: 0,
    duplicates: 0,
    buffered: true,
    bufferClosed: confirmation,
    ...(confirmation ? {} : { notice: outcome.notice }),
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["POST"])) return;

  const domain = await authorizeInbound(req, res);
  if (!domain) return;

  const message = parseInboundPayload(req.body);
  if (!message) return res.status(400).json({ error: "Nieprawidłowa wiadomość." });

  const target = parseForwardingRecipient(message.recipient, domain);
  if (!target) return res.status(404).json({ error: "Nieznany adres." });

  const admin = supabaseAdmin();
  const address = await findAddress(admin, target.kind, target.token);
  if (!address) return res.status(404).json({ error: "Nieznany adres." });

  if (target.kind === "letters") return handleLetters(admin, address, message, res);
  if (target.kind === "tickets") return handleTickets(admin, address, message, res);

  const stored = await bufferMessage(admin, address, message);
  if (!stored) return res.status(500).json({ error: "Nie udało się zapisać wiadomości." });
  return res.status(202).end();
}

/** Temat i treść odpowiedzi dla bramki (wysyła ją jako reply z adresu biletów do nadawcy). */
function noticeFor(notice: TicketNotice, subject: string): { subject: string; body: string } {
  return { subject: ticketNoticeSubject(notice), body: ticketNoticeBody(notice, subject) };
}

/** Zamknięcie bufora adresu biletów (tylko pierwszy raz – kolejne wywołania nic nie zmieniają). */
async function closeTicketBuffer(admin: ReturnType<typeof supabaseAdmin>, addressId: string): Promise<void> {
  const { error } = await admin
    .from("mail_forwarding_addresses")
    .update({ buffer_closed_at: new Date().toISOString() })
    .eq("id", addressId)
    .is("buffer_closed_at", null);
  if (error) console.error("[mail/inbound] zamknięcie bufora:", error.message);
}

/** Bufor Poczty (szyfrowany, wygasa po MAIL_INBOX_RETENTION_HOURS); bez treści PDF. */
async function bufferMessage(
  admin: ReturnType<typeof supabaseAdmin>,
  address: { id: string; user_id: string },
  message: InboundMessage
): Promise<boolean> {
  const attachments = message.attachments.map(({ pdfBase64: _pdf, ...rest }) => rest);
  const payload = JSON.stringify({ ...message, attachments, receivedAt: new Date().toISOString() });
  const { error } = await admin.from("mail_inbox").insert({
    user_id: address.user_id,
    forwarding_id: address.id,
    payload_encrypted: encryptToken(payload),
    expires_at: new Date(Date.now() + MAIL_INBOX_RETENTION_HOURS * 3_600_000).toISOString(),
  });
  return !error;
}
