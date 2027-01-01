// lib/server/mailPdf.ts
//
// PDF z treścią wiadomości e-mail do rejestru pism (pdfmake, czcionka Roboto z polskimi znakami).
// To wydruk tekstowy (nagłówki i treść), nie oryginał wiadomości – obrazy i formatowanie HTML są pomijane.

import pdfMake from "pdfmake";
import vfsFonts from "pdfmake/build/vfs_fonts";

export interface MailPdfMessage {
  from: string;
  subject: string;
  timestamp: number;
  body: string;
}

const FONT = {
  normal: "Roboto-Regular.ttf",
  bold: "Roboto-Medium.ttf",
  italics: "Roboto-Italic.ttf",
  bolditalics: "Roboto-MediumItalic.ttf",
};

let ready = false;

function setup() {
  if (ready) return;
  for (const [name, data] of Object.entries(vfsFonts as Record<string, string>)) {
    pdfMake.virtualfs.writeFileSync(name, data, "base64");
  }
  pdfMake.setFonts({ Roboto: FONT });
  // Treść pochodzi z cudzych wiadomości: żadnych odczytów z dysku ani z sieci.
  pdfMake.setUrlAccessPolicy(() => false);
  pdfMake.setLocalAccessPolicy(() => false);
  ready = true;
}

const sentAt = (timestamp: number) =>
  new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(
    new Date(timestamp)
  );

export async function renderMailPdf(signature: string, message: MailPdfMessage): Promise<Uint8Array> {
  setup();
  const headers: [string, string][] = [
    ["Sygnatura", signature],
    ["Od", message.from],
    ["Data przekazania", sentAt(message.timestamp)],
    ["Temat", message.subject],
  ];
  const pdf = pdfMake.createPdf({
    info: { title: `${signature} ${message.subject}` },
    defaultStyle: { font: "Roboto", fontSize: 10.5, lineHeight: 1.2 },
    content: [
      ...headers
        .filter(([, value]) => value)
        .map(([label, value]) => ({ text: [{ text: `${label}: `, bold: true }, value] })),
      { text: message.body || "(brak treści tekstowej)", margin: [0, 16, 0, 0] },
    ],
  });
  return new Uint8Array(await pdf.getBuffer());
}
