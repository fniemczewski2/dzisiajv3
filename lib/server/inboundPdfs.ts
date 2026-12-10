// lib/server/inboundPdfs.ts
//
// Załączniki PDF z przekierowanej wiadomości, przycięte do limitów serwera (liczba plików i łączny
// rozmiar base64). Wspólne dla biletów (b-…) i pism dosyłanych do sprawy (s-…), żeby limit obowiązywał
// jednakowo niezależnie od adresu, na który trafiła wiadomość.

import { MAX_INBOUND_PDF_TOTAL_BASE64, MAX_INBOUND_PDFS } from "@/config/server";
import type { InboundMessage } from "@/lib/mail/inbound";

export interface InboundPdf {
  filename: string;
  base64: string;
}

export function inboundPdfs(message: InboundMessage): InboundPdf[] {
  const out: InboundPdf[] = [];
  let total = 0;
  for (const a of message.attachments) {
    if (!a.pdfBase64) continue;
    if (out.length >= MAX_INBOUND_PDFS) break;
    // Za duży załącznik pomijamy, ale kolejne (mniejsze) pliki z tej samej wiadomości nadal bierzemy.
    if (total + a.pdfBase64.length > MAX_INBOUND_PDF_TOTAL_BASE64) continue;
    total += a.pdfBase64.length;
    out.push({ filename: a.filename, base64: a.pdfBase64 });
  }
  return out;
}
