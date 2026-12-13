// lib/meetingLinks.ts
//
// Linki do spotkań online (Teams, Google Meet, Zoom, Webex, Whereby, Jitsi) w wydarzeniach.
// Jedno miejsce dla wszystkich źródeł: zaproszeń z poczty, importu z Google Calendar i Outlooka
// oraz wpisów ręcznych. Pole „miejsce” ma być czytelne („Microsoft Teams”), a adres ma zostać
// klikalny – dlatego nazwa dostawcy i adres są rozdzielone.

export interface MeetingLink {
  url: string;
  /** Nazwa dostawcy do pokazania użytkownikowi. */
  provider: string;
}

/** Kolejność ma znaczenie: pierwszy pasujący wzorzec nadaje nazwę. */
const PROVIDERS: ReadonlyArray<{ host: RegExp; provider: string }> = [
  { host: /(?:^|\.)teams\.(?:microsoft|live)\.com$/i, provider: "Microsoft Teams" },
  { host: /(?:^|\.)meet\.google\.com$/i, provider: "Google Meet" },
  { host: /(?:^|\.)zoom\.us$/i, provider: "Zoom" },
  { host: /(?:^|\.)webex\.com$/i, provider: "Webex" },
  { host: /(?:^|\.)whereby\.com$/i, provider: "Whereby" },
  { host: /(?:^|\.)meet\.jit\.si$/i, provider: "Jitsi Meet" },
];

const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;
/** Znaki, które w zdaniu kończą adres, a nie należą do niego. */
const TRAILING = new Set([".", ",", ";", ":", "!", "?", ")", "]", "}", ">", "'", '"']);

function trimTrailing(url: string): string {
  let end = url.length;
  while (end > 0 && TRAILING.has(url[end - 1])) end--;
  return url.slice(0, end);
}

/** Nazwa dostawcy dla adresu; null, gdy to nie jest znane spotkanie online. */
export function meetingProvider(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  return PROVIDERS.find((p) => p.host.test(host))?.provider ?? null;
}

/** Linki do spotkań znalezione w podanych tekstach, bez powtórzeń, w kolejności wystąpienia. */
export function findMeetingLinks(...texts: (string | null | undefined)[]): MeetingLink[] {
  const seen = new Set<string>();
  const out: MeetingLink[] = [];
  for (const text of texts) {
    if (!text) continue;
    for (const match of text.matchAll(URL_RE)) {
      const url = trimTrailing(match[0]);
      if (seen.has(url)) continue;
      const provider = meetingProvider(url);
      if (!provider) continue;
      seen.add(url);
      out.push({ url, provider });
    }
  }
  return out;
}

/**
 * Miejsce wydarzenia do zapisania: adres spotkania zastępujemy nazwą dostawcy, bo w polu „miejsce”
 * długi link z tokenem jest nieczytelny i ucina resztę treści. Opis miejsca podany przez organizatora
 * („sala 3”, „Microsoft Teams Meeting”) zostaje bez zmian.
 */
export function meetingPlace(location: string | null | undefined, links: readonly MeetingLink[]): string {
  const raw = (location ?? "").trim();
  if (raw && !/^https?:\/\/\S+$/i.test(raw)) return raw;
  if (raw) return meetingProvider(raw) ?? raw;
  return links[0]?.provider ?? "";
}

/** Link do dołączenia dla wydarzenia: szukamy w miejscu, potem w opisie. */
export function eventMeetingLink(event: { place?: string | null; description?: string | null }): MeetingLink | null {
  return findMeetingLinks(event.place, event.description)[0] ?? null;
}
