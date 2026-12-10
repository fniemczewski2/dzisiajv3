// lib/server/letterInbound.ts
//
// Pisma dosyłane pocztą: wiadomość przekierowana na adres s-<token>@… z sygnaturą sprawy w temacie.
// PDF-y trafiają jako odpowiedź do ostatniego pisma w sprawie (trigger letters_mark_answered ustawia
// status „odpowiedź” i datę otrzymania). Nie zakładamy nowego pisma: sygnatura i numer kolejny należą
// do pism wychodzących użytkownika, a nadanie ich dokumentowi organu byłoby błędem w rejestrze.
// Treść wiadomości trafia do bufora Poczty przez pages/api/mail/inbound.ts – tutaj zapisujemy tylko pliki.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isSenderAllowed, signatureFromSubject } from "@/lib/letterCases";
import type { InboundMessage } from "@/lib/mail/inbound";
import { inboundPdfs } from "@/lib/server/inboundPdfs";
import { MAX_LETTER_ATTACHMENTS } from "@/config/limits";

export type LetterImportOutcome =
  | { status: "filed"; signature: string; attachments: number }
  | { status: "sender-rejected" }
  | { status: "no-signature" }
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

export async function importLetterMail(
  admin: SupabaseClient,
  userId: string,
  message: InboundMessage,
  allowedSenders: readonly string[]
): Promise<LetterImportOutcome> {
  if (!isSenderAllowed(message.from, allowedSenders)) return { status: "sender-rejected" };

  const signature = signatureFromSubject(message.subject);
  if (!signature) return { status: "no-signature" };

  const { data: letterCase } = await admin
    .from("letter_cases")
    .select("id")
    .eq("user_id", userId)
    .eq("signature", signature)
    .maybeSingle();
  if (!letterCase) return { status: "unknown-case", signature };

  const target = await lastLetterOfCase(admin, userId, letterCase.id as string);
  if (!target) return { status: "unknown-case", signature };

  const pdfs = inboundPdfs(message);
  if (pdfs.length === 0) return { status: "no-attachments", signature };

  const { count } = await admin
    .from("letter_attachments")
    .select("id", { count: "exact", head: true })
    .eq("letter_id", target.id)
    .eq("kind", "response");
  const room = MAX_LETTER_ATTACHMENTS - (count ?? 0);
  if (room <= 0) return { status: "limit", signature, attachments: 0 };

  let added = 0;
  for (const pdf of pdfs.slice(0, room)) {
    const bytes = Buffer.from(pdf.base64, "base64");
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
      file_name: (pdf.filename || "odpowiedz.pdf").slice(0, 200),
      size_bytes: bytes.length,
    });
    if (error) {
      console.error("[letterInbound] zapis załącznika:", error.message);
      await admin.storage.from("letters").remove([path]);
      continue;
    }
    added++;
  }

  if (added < pdfs.length && room < pdfs.length) return { status: "limit", signature, attachments: added };
  return { status: "filed", signature, attachments: added };
}
