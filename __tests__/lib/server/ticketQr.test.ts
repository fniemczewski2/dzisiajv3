// __tests__/lib/server/ticketQr.test.ts
//
// Odczyt kodu 2D z biletu. Bilety kolejowe (UIC 918.3) niosą kod **Aztec**, nie QR – dekoder tylko
// dla QR nie odczytywał ich wcale, więc test koduje Aztec i sprawdza, że wraca ta sama treść.
//
// Renderowania PDF tu nie ma (pdfjs i płótno nie działają w jsdom): testujemy dekoder i podział
// strony na wycinki, bo cała strona naraz nie daje odczytu – detektor gubi celownik wśród tekstu.

import { describe, it, expect } from "vitest";
import { AztecCodeWriter, QRCodeWriter, BarcodeFormat, EncodeHintType, type BitMatrix } from "@zxing/library";
import { decodeImage, regions, extractTicketQr } from "@/lib/server/ticketQr";

/** Macierz kodu → piksele RGBA, z marginesem i powiększeniem modułu (jak po renderowaniu PDF). */
function toImage(matrix: BitMatrix, moduleSize = 6, quiet = 24) {
  const width = matrix.getWidth() * moduleSize + quiet * 2;
  const height = matrix.getHeight() * moduleSize + quiet * 2;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < matrix.getHeight(); y += 1) {
    for (let x = 0; x < matrix.getWidth(); x += 1) {
      if (!matrix.get(x, y)) continue;
      for (let dy = 0; dy < moduleSize; dy += 1) {
        for (let dx = 0; dx < moduleSize; dx += 1) {
          const offset = ((quiet + y * moduleSize + dy) * width + quiet + x * moduleSize + dx) * 4;
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
        }
      }
    }
  }
  return { data, width, height };
}

const PAYLOAD = "#UT01005900FRANCISZEK-TEST-PAYLOAD-0123456789";

describe("decodeImage", () => {
  it("odczytuje kod Aztec (format biletów kolejowych) i podaje jego format", () => {
    const matrix = new AztecCodeWriter().encode(PAYLOAD, BarcodeFormat.AZTEC, 0, 0);
    // Format jest potrzebny przy rysowaniu kodu na nowo: ta sama treść jako QR nie zostanie przyjęta.
    expect(decodeImage(toImage(matrix))).toEqual({ payload: PAYLOAD, format: "aztec" });
  });

  it("odczytuje też QR – inni przewoźnicy i wejściówki", () => {
    // QRCodeWriter zwraca gotową bitmapę w podanym rozmiarze (moduł = 1 px), stąd mniejsze powiększenie.
    // Bez podpowiedzi QRCodeWriter w tej wersji rzuca wyjątkiem – wymaga choćby pustej mapy.
    const hints = new Map([[EncodeHintType.MARGIN, 0]]);
    const matrix = new QRCodeWriter().encode(PAYLOAD, BarcodeFormat.QR_CODE, 60, 60, hints) as unknown as BitMatrix;
    expect(decodeImage(toImage(matrix, 4, 24))).toEqual({ payload: PAYLOAD, format: "qrcode" });
  });

  it("obraz bez kodu zwraca null, nie wyjątek", () => {
    const width = 120;
    const height = 120;
    expect(decodeImage({ data: new Uint8ClampedArray(width * height * 4).fill(255), width, height })).toBeNull();
  });
});

describe("regions", () => {
  it("wycinki pokrywają całą stronę i zachodzą na siebie", () => {
    const list = regions(1000, 2000);
    expect(list).toHaveLength(9);
    const right = Math.max(...list.map((r) => r.x + r.w));
    const bottom = Math.max(...list.map((r) => r.y + r.h));
    expect(right).toBe(1000);
    expect(bottom).toBe(2000);
    // Zakładka: kod na granicy dwóch pól mieści się w całości w trzecim.
    expect(list[1].x).toBeLessThan(list[0].x + list[0].w);
  });
});

describe("extractTicketQr", () => {
  it("niepoprawny plik nie przerywa importu biletu", async () => {
    expect(await extractTicketQr(Buffer.from("to nie jest PDF"))).toBeNull();
  });
});
