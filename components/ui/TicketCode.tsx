// components/ui/TicketCode.tsx
//
// Kod 2D biletu rysowany ponownie z zapisanej treści. Format ma znaczenie: bilety kolejowe
// (UIC 918.3) niosą kod Aztec i czytnik konduktora oczekuje właśnie jego – ta sama treść
// narysowana jako QR nie zostanie przyjęta.
//
// Aztec rysujemy enkoderem ZXing, QR dotychczasowym komponentem. Enkoder ładuje się dopiero przy
// pierwszym pokazaniu kodu (dynamiczny import), więc nie powiększa głównego pakietu.

import { useEffect, useState } from "react";
import QrCode from "./QrCode";

interface Props {
  value: string;
  size: number;
  /** „aztec” dla biletów kolejowych; brak wartości = kod zapisany przed rozpoznawaniem formatu. */
  format?: "aztec" | "qrcode" | null;
}

/** Macierz modułów kodu → SVG: prostokąt tła plus jedna ścieżka z ciemnymi modułami. */
function matrixToPath(matrix: boolean[][]): string {
  let path = "";
  for (const [y, row] of matrix.entries()) {
    for (const [x, dark] of row.entries()) {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return path;
}

export default function TicketCode({ value, size, format }: Readonly<Props>) {
  const [matrix, setMatrix] = useState<boolean[][] | null>(null);
  const [failed, setFailed] = useState(false);
  const aztec = format === "aztec";

  useEffect(() => {
    if (!aztec) return;
    let active = true;
    void (async () => {
      try {
        const { AztecCodeWriter, BarcodeFormat } = await import("@zxing/library");
        const bits = new AztecCodeWriter().encode(value, BarcodeFormat.AZTEC, 0, 0);
        const rows: boolean[][] = [];
        for (let y = 0; y < bits.getHeight(); y += 1) {
          const row: boolean[] = [];
          for (let x = 0; x < bits.getWidth(); x += 1) row.push(bits.get(x, y));
          rows.push(row);
        }
        if (active) setMatrix(rows);
      } catch {
        // Nieczytelna treść kodu: pokazujemy komunikat zamiast pustego miejsca.
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [aztec, value]);

  if (!aztec) return <QrCode value={value} size={size} />;

  if (failed) {
    return (
      <p className="text-center text-sm text-text-secondary" style={{ width: size }}>
        Nie udało się narysować kodu z tego biletu.
      </p>
    );
  }

  if (!matrix) {
    return (
      <div className="animate-pulse rounded-lg bg-surface" style={{ width: size, height: size }} aria-hidden="true" />
    );
  }

  const modules = matrix.length;
  // Margines (cicha strefa) 2 moduły – czytniki wymagają jasnego obramowania wokół kodu.
  const quiet = 2;
  const span = modules + quiet * 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${span} ${span}`}
      shapeRendering="crispEdges"
      aria-label="Kod z biletu"
    >
      <title>Kod z biletu</title>
      <rect width={span} height={span} fill="#ffffff" />
      <g transform={`translate(${quiet} ${quiet})`}>
        <path d={matrixToPath(matrix)} fill="#000000" />
      </g>
    </svg>
  );
}
