// lib/yearSummary/media.ts
//
// Podsumowanie roku dla modułu Filmy. Tabela `movies` nie ma daty obejrzenia – jest tylko znacznik
// `watched` i `updated_at`, więc rokiem obejrzenia jest rok ostatniej zmiany wpisu. To przybliżenie:
// pozycja oznaczona jako obejrzana w 2025, ale poprawiona w 2026, trafi do 2026. Interfejs mówi o tym
// wprost, zamiast podawać liczbę jako pewną.

export interface MovieYearRow {
  title: string;
  genre: string | null;
  media_type: string | null;
  watched: boolean;
  updated_at: string;
}

export interface MediaYear {
  watched: number;
  byMonth: number[];
  byGenre: { name: string; count: number }[];
  byType: { name: string; count: number }[];
}

const MEDIA_TYPE_LABELS: Readonly<Record<string, string>> = { movie: "Filmy", series: "Seriale", tv: "Seriale" };

const monthIndex = (updatedAt: string): number => Number(updatedAt.slice(5, 7)) - 1;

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
    if (!row.watched) continue;
    watched += 1;
    const month = monthIndex(row.updated_at);
    if (month >= 0 && month < 12) byMonth[month] += 1;
    const genre = row.genre?.trim() || "Bez gatunku";
    genres.set(genre, (genres.get(genre) ?? 0) + 1);
    const type = MEDIA_TYPE_LABELS[row.media_type ?? ""] ?? "Inne";
    types.set(type, (types.get(type) ?? 0) + 1);
  }

  return { watched, byMonth, byGenre: byCountDesc(genres), byType: byCountDesc(types) };
}
