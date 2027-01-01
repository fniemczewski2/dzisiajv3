// hooks/db/useMovies.ts

import { useCallback } from "react";
import { getAppDate } from "@/lib/dateUtils";
import type { Movie, MovieInsert, NewMovieData } from "@/types/movies";
import { useToast } from "@/providers/ToastProvider";
import { buildMovieData, fetchMediaDetails } from "@/lib/tmdb";
import { useCrudResource } from "./useCrudResource";

import { omit } from "@/lib/objectUtils";
const MESSAGES = {
  fetchError: "Błąd pobierania filmów i seriali.",
  added: "Dodano do listy",
  addError: "Błąd dodawania pozycji.",
  edited: "Zaktualizowano pozycję",
  editError: "Błąd aktualizacji pozycji.",
  deleted: "Usunięto z listy",
  deleteError: "Błąd usuwania pozycji.",
  confirmDelete: "Czy chcesz usunąć tę pozycję z listy?",
};

export function useMovies() {
  const { toast } = useToast();
  const crud = useCrudResource<Movie, MovieInsert>({
    table: "movies",
    insertPosition: "start",
    buildOptimistic: (payload, tempId, userId) => {
      const now = new Date().toISOString();
      return { ...payload, id: tempId, user_id: userId, created_at: now, updated_at: now };
    },
    describeItem: (movie) => movie.title,
    messages: MESSAGES,
  });

  const findMovie = useCallback((id: string) => crud.items.find((m) => m.id === id), [crud.items]);

  const addMovie = useCallback(
    async (data: NewMovieData): Promise<boolean> => {
      const isTv = data.media_type === "tv";
      const created = await crud.add({
        ...data,
        watched: false,
        notes: "",
        progress_season: isTv ? 1 : null,
        progress_episode: isTv ? 0 : null,
      });
      return Boolean(created);
    },
    [crud]
  );

  const updateMovie = useCallback(
    async (movie: Movie, options: { silent?: boolean } = {}): Promise<boolean> => {
      const { id } = movie;
      const updates = omit(movie, ["id", "user_id", "created_at"]);
      const saved = await crud.patch(
        id,
        { ...updates, updated_at: new Date().toISOString() },
        {
          silent: options.silent,
          successMessage: MESSAGES.edited,
          errorMessage: MESSAGES.editError,
        }
      );
      return Boolean(saved);
    },
    [crud]
  );

  const deleteMovie = useCallback(
    async (id: string): Promise<void> => {
      await crud.remove(id);
    },
    [crud]
  );

  const toggleWatched = useCallback(
    async (id: string): Promise<void> => {
      const movie = findMovie(id);
      if (!movie) return;
      const nextWatched = !movie.watched;
      // Datę obejrzenia ustawia także trigger w bazie; podajemy ją tutaj, żeby karta pokazała ją od razu.
      const watchedAt = nextWatched ? (movie.watched_at ?? getAppDate()) : null;
      const saved = await updateMovie({ ...movie, watched: nextWatched, watched_at: watchedAt }, { silent: true });
      if (!saved) return;
      const isTv = movie.media_type === "tv";
      const watchedMessage = isTv ? "Oznaczono jako obejrzany serial" : "Oznaczono jako obejrzany";
      toast.success(nextWatched ? watchedMessage : "Cofnięto obejrzenie");
    },
    [findMovie, updateMovie, toast]
  );

  const updateNotes = useCallback(
    async (id: string, notes: string): Promise<void> => {
      const movie = findMovie(id);
      if (!movie) return;
      await crud.patch(id, { notes }, { successMessage: "Zapisano notatki", errorMessage: MESSAGES.editError });
    },
    [findMovie, crud]
  );

  /** Postęp serialu – zapis cichy, bo użytkownik klika go wielokrotnie. */
  const updateProgress = useCallback(
    async (id: string, season: number, episode: number): Promise<void> => {
      const movie = findMovie(id);
      if (!movie) return;
      const maxSeason = movie.seasons_count && movie.seasons_count > 0 ? movie.seasons_count : Number.POSITIVE_INFINITY;
      const s = Math.min(Math.max(1, Math.round(season)), maxSeason);
      const e = Math.max(0, Math.round(episode));
      await updateMovie({ ...movie, progress_season: s, progress_episode: e }, { silent: true });
    },
    [findMovie, updateMovie]
  );

  /** Pobiera aktualne dane z TMDB (nowe sezony, status, ocena, platformy). Notatki i postęp zostają. */
  /**
   * Odświeżenie jednej pozycji. `silent` wycisza komunikaty – przy odświeżaniu całej listy
   * pokazujemy jedno podsumowanie zamiast toasta na każdy tytuł.
   */
  const refreshFromTmdb = useCallback(
    async (id: string, options: { silent?: boolean } = {}): Promise<void> => {
      const movie = findMovie(id);
      if (!movie?.tmdb_id) return;
      const mediaType = movie.media_type ?? "movie";
      try {
        const details = await fetchMediaDetails(mediaType, movie.tmdb_id);
        const fresh = buildMovieData(
          {
            tmdbId: movie.tmdb_id,
            mediaType,
            title: movie.title,
            year: movie.release_year ?? null,
            rating: movie.rating,
            overview: movie.description ?? "",
            posterPath: movie.poster_path ?? null,
            genreIds: [],
          },
          details
        );
        const previousSeasons = movie.seasons_count ?? 0;
        await updateMovie(
          {
            ...movie,
            rating: fresh.rating,
            platforms: fresh.platforms ?? movie.platforms,
            genre: movie.genre || fresh.genre,
            description: movie.description || fresh.description,
            poster_path: fresh.poster_path ?? movie.poster_path ?? null,
            release_year: fresh.release_year ?? movie.release_year ?? null,
            seasons_count: fresh.seasons_count,
            episodes_count: fresh.episodes_count,
            series_status: fresh.series_status,
          },
          { silent: true }
        );
        const newSeasons = (fresh.seasons_count ?? 0) - previousSeasons;
        if (options.silent) return;
        toast.success(
          mediaType === "tv" && previousSeasons > 0 && newSeasons > 0
            ? `Nowe sezony: +${newSeasons}`
            : "Odświeżono dane z TMDB"
        );
      } catch (err) {
        if (options.silent) throw err;
        toast.error("Nie udało się odświeżyć danych z TMDB");
      }
    },
    [findMovie, updateMovie, toast]
  );

  const refresh = useCallback(async () => {
    await crud.refetch();
  }, [crud]);

  /**
   * Odświeża dane wszystkich zapisanych pozycji (platformy, oceny, sezony). Pozycje idą po kolei,
   * bo każda to osobne zapytanie do TMDB objęte limitem po stronie proxy.
   */
  const refreshAllFromTmdb = useCallback(async (): Promise<{ updated: number; failed: number }> => {
    const withTmdb = crud.items.filter((m) => m.tmdb_id);
    let updated = 0;
    let failed = 0;
    for (const movie of withTmdb) {
      try {
        // NOSONAR: po kolei – równoległe odpytanie TMDB wyczerpałoby limit zapytań.
        await refreshFromTmdb(movie.id, { silent: true });
        updated += 1;
      } catch {
        // Pojedyncza nieudana pozycja nie przerywa odświeżania pozostałych – liczymy ją w podsumowaniu.
        failed += 1;
      }
    }
    return { updated, failed };
  }, [crud.items, refreshFromTmdb]);

  return {
    movies: crud.items,
    loading: crud.loading,
    fetching: crud.fetching,
    addMovie,
    updateMovie,
    deleteMovie,
    toggleWatched,
    updateNotes,
    updateProgress,
    refreshFromTmdb,
    refreshAllFromTmdb,
    refresh,
  };
}
