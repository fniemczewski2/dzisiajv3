// lib/mail/pixel.ts
//
// Piksel śledzący otwarcie wysłanej wiadomości: adres obrazka, wersja HTML treści i obraz zwracany przez endpoint.
// Bez dostępu do bazy – zapis otwarć robi pages/api/mail/pixel/[token].ts.
//
// Ograniczenia tej metody (świadomie, bo wpływają na interpretację wyniku): Gmail i Outlook pobierają obrazy
// przez własne proxy i trzymają je w pamięci podręcznej, więc jedno otwarcie może dać wiele odczytów albo
// żadnego; klient z wyłączonymi obrazami nigdy nie odnotuje otwarcia. Wynik mówi „obrazek został pobrany”,
// nie „człowiek przeczytał wiadomość”.

/** Przezroczysty GIF 1×1 (43 bajty) – najmniejszy obraz akceptowany przez klienty poczty. */
export const PIXEL_GIF_BASE64 = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (c) => ESCAPES[c]);
}

import { trimChars } from "@/lib/text";

/** Adres piksela dla tokenu; `appUrl` bez ukośnika na końcu. */
export function pixelUrl(appUrl: string, token: string): string {
  return `${trimChars(appUrl, "/", "end")}/api/mail/pixel/${encodeURIComponent(token)}.gif`;
}

/**
 * Treść tekstowa → HTML z pikselem na końcu. Wiadomość jest wysyłana jako multipart/alternative,
 * więc odbiorca bez obsługi HTML widzi niezmieniony tekst.
 */
export function htmlBodyWithPixel(body: string, url: string): string {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replaceAll("\n", "<br />")}</p>`)
    .join("\n");
  return `<!doctype html><html lang="pl"><body>\n${paragraphs}\n<img src="${escapeHtml(url)}" width="1" height="1" alt="" style="width:1px;height:1px;border:0" />\n</body></html>`;
}
