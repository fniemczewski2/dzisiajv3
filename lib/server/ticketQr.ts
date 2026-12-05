// lib/server/ticketQr.ts
//
// Odczyt kodu 2D z biletu PDF. Zapisujemy sam ciąg zakodowany w kodzie (podpisany przez przewoźnika),
// a aplikacja rysuje kod ponownie przy okazaniu biletu – dzięki temu nie trzeba przechowywać całego
// dokumentu z danymi osobowymi pasażera.
//
// Bilety kolejowe (PKP Intercity, norma UIC 918.3) mają kod **Aztec**, nie QR: w środku jest
// kwadratowy celownik, a nie trzy znaczniki w narożnikach. Stąd dekoder ZXing (obsługuje oba formaty),
// a nie biblioteka wyłącznie dla QR.
//
// Strona renderowana jest przez pdfjs na płótno @napi-rs/canvas (tak jak przy odczycie paragonów).

import {
  AztecCodeReader,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  QRCodeReader,
  RGBLuminanceSource,
} from "@zxing/library";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ensurePdfCanvasGlobals } from "@/lib/server/pdfCanvasGlobals";

/**
 * Skala renderowania. Przy skali 3 i niżej dekoder nie trafia w moduły gęstego kodu biletu
 * (sprawdzone na biletach PKP IC: 3 – brak, 4 – odczyt), więc 4 to minimum z zapasem.
 */
const RENDER_SCALE = 4;
/**
 * Worker pdfjs wskazujemy jawnie, w wersji zgodnej z importowanym `pdf.mjs`.
 * W projekcie są dwie kopie pdfjs: własna (pdfjs-dist) i zagnieżdżona w pdf-parse.
 */
function workerUrl(): string | null {
  const relative = "pdfjs-dist/legacy/build/pdf.worker.mjs";
  try {
    return pathToFileURL(createRequire(join(process.cwd(), "package.json")).resolve(relative)).href;
  } catch {
    // Bundle funkcji serverless: pakiety leżą obok, bez pełnej rozdzielczości modułów.
  }
  const path = join(process.cwd(), "node_modules", relative);
  return existsSync(path) ? pathToFileURL(path).href : null;
}

/** Tylko pierwsze strony – kod jest na pierwszej, a renderowanie jest kosztowne. */
const MAX_PAGES = 2;
/** Siatka wycinków: 3 × 3 z zakładką. */
const GRID = 3;
/** Zakładka sąsiednich wycinków – kod nie może wypaść na granicy dwóch pól. */
const OVERLAP = 0.5;

/**
 * Dekodery po kolei, bez MultiFormatReader: ten dokłada czytniki kodów kreskowych 1D, które przy
 * każdym wycinku wypisują ostrzeżenia na konsolę i wydłużają odczyt. Aztec jest pierwszy – tak
 * znakowane są bilety kolejowe; QR zostaje dla innych przewoźników i wejściówek.
 */
const READERS = [
  { format: "aztec" as const, create: () => new AztecCodeReader() },
  { format: "qrcode" as const, create: () => new QRCodeReader() },
];

/** Format kodu decyduje o tym, jak rysujemy go ponownie – czytnik konduktora oczekuje tego samego. */
export type TicketCodeFormat = (typeof READERS)[number]["format"];

export interface TicketCode {
  payload: string;
  format: TicketCodeFormat;
}

/** TRY_HARDER: kod bywa lekko rozmazany po renderowaniu PDF. */
const HINTS = new Map<DecodeHintType, unknown>([[DecodeHintType.TRY_HARDER, true]]);

interface ImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Jasność w skali szarości (ITU-R BT.601) – wejście dekodera. */
function luminance(image: ImageData): Uint8ClampedArray {
  const out = new Uint8ClampedArray(image.width * image.height);
  for (let i = 0; i < out.length; i += 1) {
    const offset = i * 4;
    out[i] = (image.data[offset] * 299 + image.data[offset + 1] * 587 + image.data[offset + 2] * 114) / 1000;
  }
  return out;
}

/** Próba odczytu jednego obrazu; brak kodu to wyjątek dekodera, nie błąd. Eksport na potrzeby testów. */
export function decodeImage(image: ImageData): TicketCode | null {
  const source = new RGBLuminanceSource(luminance(image), image.width, image.height);
  const bitmap = new BinaryBitmap(new HybridBinarizer(source));
  for (const reader of READERS) {
    try {
      const payload = reader.create().decode(bitmap, HINTS).getText().trim();
      if (payload) return { payload, format: reader.format };
    } catch {
      // Ten format nie wystąpił w wycinku – próbujemy następnego.
    }
  }
  return null;
}

/**
 * Wycinki do przeszukania. Cała strona zwykle zawodzi: detektor gubi celownik wśród tekstu biletu
 * (sprawdzone – strona w całości nie daje odczytu, ten sam kod w wycinku tak). Dlatego skanujemy
 * siatkę pól z zakładką, zaczynając od lewego górnego rogu, gdzie kod jest na biletach PKP IC.
 */
export function regions(width: number, height: number): { x: number; y: number; w: number; h: number }[] {
  const w = Math.round(width / (1 + (GRID - 1) * (1 - OVERLAP)));
  const h = Math.round(height / (1 + (GRID - 1) * (1 - OVERLAP)));
  const stepX = Math.round(w * (1 - OVERLAP));
  const stepY = Math.round(h * (1 - OVERLAP));
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let column = 0; column < GRID; column += 1) {
      out.push({
        x: Math.min(column * stepX, Math.max(0, width - w)),
        y: Math.min(row * stepY, Math.max(0, height - h)),
        w: Math.min(w, width),
        h: Math.min(h, height),
      });
    }
  }
  return out;
}

/**
 * Treść i format kodu z biletu; null, gdy w dokumencie go nie ma albo nie udało się go odczytać.
 * Błędy renderowania nie są wyjątkami – brak kodu nie może zablokować importu biletu.
 */
export async function extractTicketQr(pdf: Buffer): Promise<TicketCode | null> {
  try {
    await ensurePdfCanvasGlobals();
    const { createCanvas } = await import("@napi-rs/canvas");
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const worker = workerUrl();
    if (worker) pdfjs.GlobalWorkerOptions.workerSrc = worker;

    // pdfjs zapamiętuje wczytany worker w globalThis.pdfjsWorker i używa go niezależnie od wersji.
    // Czytnik tekstu biletu (pdf-parse z własną, starszą kopią pdfjs) zostawia tam swój worker, przez co
    // odczyt kodu kończył się komunikatem „The API version … does not match the Worker version …”.
    // Na czas odczytu czyścimy wpis, a potem oddajemy poprzedni – inaczej zepsulibyśmy czytnik tekstu.
    const globals = globalThis as Record<string, unknown>;
    const previousWorker = globals.pdfjsWorker;
    delete globals.pdfjsWorker;

    const task = pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: true });
    const document = await task.promise;
    try {
      const pages = Math.min(document.numPages, MAX_PAGES);
      for (let number = 1; number <= pages; number += 1) {
        // NOSONAR: strony czytamy po kolei – renderowanie zajmuje pamięć funkcji serverless.
        const code = await readPageCode(document as unknown as PdfDocument, number, createCanvas);
        if (code) return code;
      }
    } finally {
      await task.destroy();
      if (previousWorker === undefined) delete globals.pdfjsWorker;
      else globals.pdfjsWorker = previousWorker;
    }
  } catch (err) {
    console.error("[ticketQr]", err instanceof Error ? err.message : "nieznany błąd");
  }
  return null;
}

/** Jedna strona: render na płótno i próba odczytu kolejnych wycinków. */
async function readPageCode(
  document: PdfDocument,
  number: number,
  createCanvas: (w: number, h: number) => CanvasLike
): Promise<TicketCode | null> {
  const page = await document.getPage(number);
  try {
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: canvas as never, viewport }).promise;
    const context = canvas.getContext("2d");

    for (const region of regions(canvas.width, canvas.height)) {
      const code = decodeImage(context.getImageData(region.x, region.y, region.w, region.h));
      if (code) return code;
    }
    return null;
  } finally {
    page.cleanup();
  }
}

interface CanvasLike {
  width: number;
  height: number;
  getContext: (type: "2d") => {
    getImageData: (x: number, y: number, w: number, h: number) => ImageData;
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
