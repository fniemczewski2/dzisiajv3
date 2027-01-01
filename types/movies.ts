// types/movies.ts

export type MediaType = "movie" | "tv";

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  movie: "Film",
  tv: "Serial",
};

export interface Movie {
  id: string;
  user_id: string;
  title: string;
  genre: string | null;
  rating: number | null;
  /** Platformy dostępności; pusta lista zapisywana jako null. */
  platforms: string[] | null;
  description: string | null;
  watched: boolean;
  /** Data obejrzenia (yyyy-MM-dd); ustawia ją baza przy oznaczeniu, można poprawić ręcznie. */
  watched_at?: string | null;
  notes: string;
  /** Brak w starszych wierszach sprzed migracji – traktujemy jak "movie". */
  media_type?: MediaType | null;
  tmdb_id?: number | null;
  poster_path?: string | null;
  release_year?: number | null;
  seasons_count?: number | null;
  episodes_count?: number | null;
  series_status?: string | null;
  progress_season?: number | null;
  progress_episode?: number | null;
  created_at?: string;
  updated_at?: string;
}

/** Pozycja z listy udostępnionej przez inną osobę (get_shared_movies) – bez danych prywatnych właściciela. */
export type SharedMovie = Omit<Movie, "user_id" | "notes" | "watched_at" | "progress_season" | "progress_episode">;

export interface NewMovieData {
  title: string;
  genre: string | null;
  rating: number | null;
  platforms: string[] | null;
  description: string | null;
  media_type: MediaType;
  tmdb_id: number | null;
  poster_path: string | null;
  release_year: number | null;
  seasons_count: number | null;
  episodes_count: number | null;
  series_status: string | null;
}

/* ---------- Surowe odpowiedzi TMDB ---------- */

export interface TmdbGenre {
  id: number;
  name: string;
}
export interface TmdbProvider {
  provider_id: number;
  provider_name: string;
}
/** Sposoby obejrzenia w jednym kraju (abonament, wypożyczenie, zakup, z reklamami, darmowe). */
export interface TmdbRegionProviders {
  flatrate?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
  ads?: TmdbProvider[];
  free?: TmdbProvider[];
}

/** Dostępność według kraju; poza Polską sprawdzamy platformy wskazane w EXTRA_WATCH_PROVIDERS. */
export interface TmdbWatchProviders {
  results?: Partial<Record<string, TmdbRegionProviders>>;
}

/** Wynik /search/multi – filmy mają `title`, seriale `name`. */
export interface TmdbMultiResult {
  id: number;
  media_type: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  overview?: string;
  poster_path?: string | null;
  genre_ids?: number[];
  popularity?: number;
}

export interface TmdbSearchResponse {
  results?: TmdbMultiResult[];
}

export interface TmdbDetailsResponse {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  genres?: TmdbGenre[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  "watch/providers"?: TmdbWatchProviders;
}

export interface MediaSearchResult {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  rating: number | null;
  overview: string;
  posterPath: string | null;
  genreIds: number[];
}

export type MovieInsert = Omit<Movie, "id" | "user_id" | "created_at" | "updated_at">;
export type MovieUpdate = Partial<MovieInsert> & { id: string };
