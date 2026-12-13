// pages/api/mail/pixel/[token].ts
//
// Obraz piksela śledzącego z wysłanej wiadomości. Zawsze zwraca przezroczysty GIF 1×1 – także dla nieznanego
// tokenu, żeby odbiorca nie zobaczył różnicy między wiadomością śledzoną a nieśledzoną i żeby nie dało się
// sprawdzać, które tokeny istnieją. Zapisujemy wyłącznie liczbę i czas otwarć (funkcja mail_pixel_opened);
// adres IP i User-Agent odbiorcy nie są zapisywane ani logowane.

import type { NextApiRequest, NextApiResponse } from "next";
import { allowMethods } from "@/lib/server/apiGuards";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { clientIp, rateLimit } from "@/lib/server/rateLimit";
import { PIXEL_GIF_BASE64 } from "@/lib/mail/pixel";

const TOKEN_RE = /^[\w-]{20,100}$/;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET"])) return;

  const raw = typeof req.query.token === "string" ? req.query.token.replace(/\.gif$/i, "") : "";
  // Limit obejmuje tylko zapis otwarcia: odpowiedź zawsze musi być obrazkiem, bo kod 429 w treści
  // wiadomości wyglądałby jak zepsuty obraz, a klient pocztowy i tak nie ponowi żądania.
  const withinLimit = (await rateLimit("mailPixel", clientIp(req))).ok;
  if (withinLimit && TOKEN_RE.test(raw)) {
    // Brak wiersza nie jest błędem – token mógł zostać usunięty przez właściciela wiadomości.
    const { error } = await supabaseAdmin().rpc("mail_pixel_opened", { p_token: raw });
    if (error) console.error("[mail/pixel] zapis otwarcia:", error.message);
  }

  const gif = Buffer.from(PIXEL_GIF_BASE64, "base64");
  res.setHeader("Content-Type", "image/gif");
  res.setHeader("Content-Length", String(gif.length));
  // Bez pamięci podręcznej – inaczej proxy dostawcy policzyłoby tylko pierwsze otwarcie.
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Content-Security-Policy", "default-src 'none'");
  res.status(200).end(gif);
}
