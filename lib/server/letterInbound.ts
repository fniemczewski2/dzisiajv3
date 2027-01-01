// lib/server/letterInbound.ts
//
// Pisma dosyłane pocztą: wiadomość przekierowana na adres s-<token>@… z sygnaturą sprawy w temacie
// albo z sygnaturą obcą (urzędu) w temacie lub treści. Załączone PDF-y i treść wiadomości (jako PDF)
// trafiają jako odpowiedź do ostatniego pisma w sprawie (trigger letters_mark_answered ustawia status
// „odpowiedź” i datę otrzymania). Autoodpowiedzi nie są zapisywane. Nie zakładamy nowego pisma: sygnatura
// i numer kolejny należą do pism wychodzących użytkownika.

import type { SupabaseClient } from "@supabase/supabase-js";
import { caseByExternalRef, isAutoReplySubject, isSenderAllowed, signatureFromSubject } from "@/lib/letterCases";
import type { InboundMessage } from "@/lib/mail/inbound";
import { inboundPdfs } from "@/lib/server/inboundPdfs";
import { renderMailPdf } from "@/lib/server/mailPdf";
import { MAX_LETTER_ATTACHMENTS } from "@/config/limits";

export type LetterImportOutcome =
  | { status: "filed"; signature: string; attachments: number }
  | { status: "sender-rejected" }
  | { status: "no-signature" }
  | { status: "auto-reply" }
  | { status: "unknown-case"; signature: string }
  | { status: "no-attachments"; signature: string }
  | { status: "limit"; signature: string; attachments: number };

/** Nazwa pliku w Storage: zawsze .pdf, bez nazwy z wiadomości (ta trafia do kolumny file_name). */
function attachmentPath(userId: string, letterId: string): string {
  return `${userId}/${letterId}/response-${crypto.randomUUID()}.pdf`;
}

/** Pismo, do którego dopisujemy odpowiedź: ostatnie w sprawie. */
async function lastLetterOfCase(admin: SupabaseClient, userId: string, caseId: string): Promise<{ id: string } | null> {
  const { data } = await admin
    .from("letters")
    .select("id")
    .eq("user_id", userId)
    .eq("case_id", caseId)
    .order("case_item_number", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  return data ? { id: data.id as string } : null;
}

/** Sprawa po sygnaturze własnej z tematu, a bez niej – po sygnaturze obcej. */
async function findCase(
  admin: SupabaseClient,
  userId: string,
  message: InboundMessage
): Promise<{ id: string; signature: string } | LetterImportOutcome> {
  const signature = signatureFromSubject(message.subject);
  if (signature) {
    const { data } = await admin
      .from("letter_cases")
      .select("id")
      .eq("user_id", userId)
      .eq("signature", signature)
      .maybeSingle();
    return data ? { id: data.id as string, signature } : { status: "unknown-case", signature };
  }
  const { data } = await admin.from("letter_cases").select("id, signature, external_refs").eq("user_id", userId);
  const cases = (data ?? []) as { id: string; signature: string; external_refs: string[] | null }[];
  return caseByExternalRef(`${message.subject} ${message.text}`, cases) ?? { status: "no-signature" };
}

/** Załączone PDF-y, a za nimi wydruk treści wiadomości. */
async function filesToStore(signature: string, message: InboundMessage) {
  const files = inboundPdfs(message).map((pdf) => ({
    name: pdf.filename || "odpowiedz.pdf",
    bytes: Buffer.from(pdf.base64, "base64"),
  }));
  if (!message.text.trim()) return files;
  try {
    const bytes = await renderMailPdf(signature, {
      from: message.from,
      subject: message.subject,
      timestamp: Date.now(),
      body: message.text.trim(),
    });
    files.push({ name: `${signature} treść wiadomości.pdf`, bytes: Buffer.from(bytes) });
  } catch (err) {
    console.error("[letterInbound] PDF treści:", err instanceof Error ? err.message : "nieznany błąd");
  }
  return files;
}

export async function importLetterMail(
  admin: SupabaseClient,
  userId: string,
  message: InboundMessage,
  allowedSenders: readonly string[]
): Promise<LetterImportOutcome> {
  if (!isSenderAllowed(message.from, allowedSenders)) return { status: "sender-rejected" };
  if (isAutoReplySubject(message.subject)) return { status: "auto-reply" };

  const found = await findCase(admin, userId, message);
  if ("status" in found) return found;
  const { signature } = found;

  const target = await lastLetterOfCase(admin, userId, found.id);
  if (!target) return { status: "unknown-case", signature };

  const files = await filesToStore(signature, message);
  if (files.length === 0) return { status: "no-attachments", signature };

  const { count } = await admin
    .from("letter_attachments")
    .select("id", { count: "exact", head: true })
    .eq("letter_id", target.id)
    .eq("kind", "response");
  const room = MAX_LETTER_ATTACHMENTS - (count ?? 0);
  if (room <= 0) return { status: "limit", signature, attachments: 0 };

  let added = 0;
  for (const { name, bytes } of files.slice(0, room)) {
    const path = attachmentPath(userId, target.id);
    const { error: uploadError } = await admin.storage
      .from("letters")
      .upload(path, bytes, { contentType: "application/pdf" });
    if (uploadError) {
      console.error("[letterInbound] upload:", uploadError.message);
      continue;
    }
    const { error } = await admin.from("letter_attachments").insert({
      letter_id: target.id,
      user_id: userId,
      kind: "response",
      storage_path: path,
      file_name: name.slice(0, 200),
      size_bytes: bytes.length,
    });
    if (error) {
      console.error("[letterInbound] zapis załącznika:", error.message);
      await admin.storage.from("letters").remove([path]);
      continue;
    }
    added++;
  }

  if (added < files.length && room < files.length) return { status: "limit", signature, attachments: added };
  return { status: "filed", signature, attachments: added };
}
