// lib/server/ticketQr.ts
//
// Odczyt treści kodu QR z biletu PDF. Zapisujemy sam ciąg zakodowany w kodzie (podpisany przez przewoźnika),
// a aplikacja rysuje kod ponownie przy okazaniu biletu – dzięki temu nie trzeba przechowywać całego dokumentu
// z danymi osobowymi pasażera.
//
// Strona renderowana jest przez pdfjs na płótno @napi-rs/canvas (tak jak przy odczycie paragonów),
// a dekodowanie robi jsQR, który przyjmuje surowe piksele RGBA.

import jsQR from "jsqr";
import { ensurePdfCanvasGlobals } from "@/lib/server/pdfCanvasGlobals";

/** Skala renderowania: kod QR na bilecie jest mały, w oryginalnej rozdzielczości bywa nieczytelny. */
const RENDER_SCALE = 2;
/** Tylko pierwsze strony – kod QR jest na pierwszej, a renderowanie jest kosztowne. */
const MAX_PAGES = 2;

/**
 * Treść kodu QR z biletu; null, gdy w dokumencie go nie ma albo nie udało się go odczytać.
 * Błędy renderowania nie są wyjątkami – brak kodu nie może zablokować importu biletu.
 */
export async function extractTicketQr(pdf: Buffer): Promise<string | null> {
  try {
    await ensurePdfCanvasGlobals();
    const { createCanvas } = await import("@napi-rs/canvas");
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

    const task = pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: true });
    const document = await task.promise;
    try {
      const pages = Math.min(document.numPages, MAX_PAGES);
      for (let number = 1; number <= pages; number += 1) {
        // NOSONAR: strony czytamy po kolei – renderowanie zajmuje pamięć funkcji serverless.
        const payload = await readPageQr(document as unknown as PdfDocument, number, createCanvas);
        if (payload) return payload;
      }
    } finally {
      await task.destroy();
    }
  } catch (err) {
    console.error("[ticketQr]", err instanceof Error ? err.message : "nieznany błąd");
  }
  return null;
}

/** Jedna strona: render na płótno i próba odczytu kodu. */
async function readPageQr(
  document: PdfDocument,
  number: number,
  createCanvas: (w: number, h: number) => CanvasLike
): Promise<string | null> {
  const page = await document.getPage(number);
  try {
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: canvas as never, viewport }).promise;
    const context = canvas.getContext("2d");
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const found = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
    return found?.data?.trim() || null;
  } finally {
    page.cleanup();
  }
}

interface CanvasLike {
  width: number;
  height: number;
  getContext: (type: "2d") => {
    getImageData: (
      x: number,
      y: number,
      w: number,
      h: number
    ) => { data: Uint8ClampedArray; width: number; height: number };
  };
}

interface PdfDocument {
  getPage: (n: number) => Promise<PdfPage>;
}

interface PdfPage {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: { canvas: unknown; viewport: unknown }) => { promise: Promise<void> };
  cleanup: () => void;
}
