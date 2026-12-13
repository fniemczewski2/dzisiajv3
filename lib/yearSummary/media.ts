// lib/yearSummary/media.ts
//
// Podsumowanie roku dla modułu Filmy. Rok bierzemy z `watched_at` – daty obejrzenia ustawianej przy
// oznaczeniu pozycji (migracja 2026-12-12_movies_watched_at). Pozycje bez tej daty (oznaczone przed
// wprowadzeniem kolumny i nieuzupełnione w migracji) nie trafiają do żadnego roku.

export interface MovieYearRow {
  title: string;
  genre: string | null;
  media_type: string | null;
  watched: boolean;
  /** Data obejrzenia „yyyy-MM-dd”; null u pozycji sprzed wprowadzenia kolumny. */
  watched_at: string | null;
}

export interface MediaYear {
  watched: number;
  byMonth: number[];
  byGenre: { name: string; count: number }[];
  byType: { name: string; count: number }[];
}

const MEDIA_TYPE_LABELS: Readonly<Record<string, string>> = { movie: "Filmy", series: "Seriale", tv: "Seriale" };

const monthIndex = (watchedAt: string): number => Number(watchedAt.slice(5, 7)) - 1;

const byCountDesc = (map: Map<string, number>) =>
  [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl"));

export function summarizeMedia(rows: readonly MovieYearRow[]): MediaYear {
  const byMonth = Array.from({ length: 12 }, () => 0);
  const genres = new Map<string, number>();
  const types = new Map<string, number>();
  let watched = 0;

  for (const row of rows) {
    if (!row.watched || !row.watched_at) continue;
    watched += 1;
    const month = monthIndex(row.watched_at);
    if (month >= 0 && month < 12) byMonth[month] += 1;
    const genre = row.genre?.trim() || "Bez gatunku";
    genres.set(genre, (genres.get(genre) ?? 0) + 1);
    const type = MEDIA_TYPE_LABELS[row.media_type ?? ""] ?? "Inne";
    types.set(type, (types.get(type) ?? 0) + 1);
  }

  return { watched, byMonth, byGenre: byCountDesc(genres), byType: byCountDesc(types) };
}
