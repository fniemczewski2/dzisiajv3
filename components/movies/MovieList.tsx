// components/movies/MovieList.tsx

import React, { useState, useMemo } from "react";
import { useToast } from "@/providers/ToastProvider";
import { Search } from "lucide-react";
import { useSettings } from "@/hooks/db/useSettings";
import { AddButton, RefreshButton } from "../ui/CommonButtons";
import SearchBar from "../ui/SearchBar";
import MovieAddForm from "./MovieForm";
import MovieCard from "./MovieCard";
import NoResultsState from "../ui/NoResultsState";
import type { MediaType, Movie, NewMovieData } from "@/types/movies";
import { formatPlatforms, hasPlatform, platformOptions } from "@/lib/moviePlatforms";

const EMPTY_LABEL: Partial<Record<string, string>> = { tv: "seriali", movie: "filmów" };
interface MoviesProps {
  movies: Movie[];
  addMovie: (movie: NewMovieData) => Promise<boolean>;
  updateMovie: (movie: Movie) => Promise<void>;
  deleteMovie: (id: string) => Promise<void>;
  toggleWatched: (id: string) => Promise<void>;
  updateNotes: (id: string, notes: string) => Promise<void>;
  updateProgress: (id: string, season: number, episode: number) => Promise<void>;
  refreshFromTmdb: (id: string) => Promise<void>;
  /** Odświeżenie dostępności na platformach dla wszystkich zapisanych pozycji. */
  refreshAllFromTmdb: () => Promise<{ updated: number; failed: number }>;
  loading: boolean;
}

type TypeFilter = MediaType | "all";

const typeOf = (m: Movie): MediaType => m.media_type ?? "movie";

function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const last = n % 10;
  const lastTwo = n % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

function sortMovies(movies: readonly Movie[], sortType = "updated_desc"): Movie[] {
  const byDate = (a: Movie, b: Movie) =>
    new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime();
  const sortFn = (a: Movie, b: Movie) => {
    if (sortType === "alphabetical") return a.title.localeCompare(b.title, "pl");
    if (sortType === "rating") {
      const diff = (b.rating ?? -1) - (a.rating ?? -1);
      if (diff !== 0) return diff;
    }
    return byDate(a, b);
  };
  return [...movies.filter((m) => !m.watched).sort(sortFn), ...movies.filter((m) => m.watched).sort(sortFn)];
}

export default function MovieWatchlist({
  movies,
  loading,
  addMovie,
  updateMovie,
  deleteMovie,
  toggleWatched,
  updateNotes,
  updateProgress,
  refreshFromTmdb,
  refreshAllFromTmdb,
}: Readonly<MoviesProps>) {
  const { settings } = useSettings();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  /** Filtr platformy; "all" = bez ograniczenia. */
  const [platformFilter, setPlatformFilter] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const tv = movies.filter((m) => typeOf(m) === "tv").length;
    return { all: movies.length, movie: movies.length - tv, tv };
  }, [movies]);

  const sortedMovies = useMemo(() => sortMovies(movies, settings?.sort_movies), [movies, settings?.sort_movies]);

  /** Platformy obecne w kolekcji – opcje filtra. Znikają, gdy ostatnia pozycja z platformy zniknie. */
  const platforms = useMemo(() => platformOptions(movies), [movies]);

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("pl");
    return sortedMovies.filter((m) => {
      if (typeFilter !== "all" && typeOf(m) !== typeFilter) return false;
      if (platformFilter !== "all" && !hasPlatform(m.platforms, platformFilter)) return false;
      if (!q) return true;
      return (
        m.title.toLocaleLowerCase("pl").includes(q) ||
        (m.genre ?? "").toLocaleLowerCase("pl").includes(q) ||
        formatPlatforms(m.platforms).toLocaleLowerCase("pl").includes(q)
      );
    });
  }, [sortedMovies, searchQuery, typeFilter, platformFilter]);

  const suggestions = useMemo(
    () => Array.from(new Set(movies.map((m) => m.title))).sort((a, b) => a.localeCompare(b, "pl")),
    [movies]
  );

  const resultsLabel = `Znaleziono: ${filteredMovies.length} ${plural(filteredMovies.length, "pozycję", "pozycje", "pozycji")}`;

  const handleAddMovie = async (data: NewMovieData): Promise<boolean> => {
    const ok = await addMovie(data);
    if (ok) setShowAddForm(false);
    return ok;
  };

  const toggleNotes = (movieId: string) => {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      if (next.has(movieId)) next.delete(movieId);
      else next.add(movieId);
      return next;
    });
  };

  const tabs: { value: TypeFilter; label: string; count: number }[] = [
    { value: "all", label: "Wszystko", count: counts.all },
    { value: "movie", label: "Filmy", count: counts.movie },
    { value: "tv", label: "Seriale", count: counts.tv },
  ];

  const emptyText = EMPTY_LABEL[typeFilter] ?? "filmów ani seriali";
  const isFiltering = searchQuery.trim().length > 0 || platformFilter !== "all";

  /** Odświeżenie dostępności dla całej listy z podsumowaniem w komunikacie. */
  const handleRefreshAll = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      // Jedno podsumowanie zamiast komunikatu na każdą pozycję.
      const { updated, failed } = await refreshAllFromTmdb();
      if (!updated && !failed) toast.info("Brak pozycji powiązanych z TMDB.");
      else if (failed) toast.info(`Zaktualizowano pozycje: ${updated}. Nie udało się: ${failed}.`);
      else toast.success(`Zaktualizowano pozycje: ${updated}.`);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <>
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="page-title">Filmy i seriale</h1>
        <div className="flex items-center gap-2">
          {/* Katalogi platform zmieniają się co miesiąc – stąd ręczne odświeżenie całej listy. */}
          <RefreshButton onClick={() => void handleRefreshAll()} small />
          {!showAddForm && <AddButton onClick={() => setShowAddForm(true)} />}
        </div>
      </div>

      {showAddForm && (
        <div className="mb-8">
          <MovieAddForm onSubmit={handleAddMovie} onCancel={() => setShowAddForm(false)} loading={loading} />
        </div>
      )}

      <div role="tablist" aria-label="Rodzaj" className="mb-4 flex gap-1.5 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={typeFilter === t.value}
            onClick={() => setTypeFilter(t.value)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-bold whitespace-nowrap transition-colors ${
              typeFilter === t.value
                ? "border-primary bg-secondary text-white"
                : "border-line bg-surface text-text-secondary hover:text-text"
            }`}
          >
            {t.label} <span className={typeFilter === t.value ? "opacity-80" : "text-text-muted"}>{t.count}</span>
          </button>
        ))}
      </div>

      {platforms.length > 0 && (
        <div className="mb-4">
          <label htmlFor="movies-platform-filter" className="form-label">
            Platforma:
          </label>
          <select
            id="movies-platform-filter"
            className="input-field"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
          >
            <option value="all">Wszystkie platformy</option>
            {platforms.map((platform) => (
              <option key={platform} value={platform}>
                {platform}
              </option>
            ))}
          </select>
        </div>
      )}

      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Szukaj po tytule, gatunku lub platformie..."
        suggestions={suggestions}
        resultsCount={isFiltering ? filteredMovies.length : undefined}
        resultsLabel={isFiltering ? resultsLabel : undefined}
        className="mb-8"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredMovies.length === 0 ? (
          <div className="col-span-full rounded-card border border-dashed border-line bg-surface py-16 text-center">
            {isFiltering && <Search className="mx-auto mb-4 h-12 w-12 text-text-muted opacity-50" />}
            <NoResultsState text={emptyText} isSearch={isFiltering} />
          </div>
        ) : (
          filteredMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              onToggleWatched={() => toggleWatched(movie.id)}
              onDelete={() => deleteMovie(movie.id)}
              onUpdate={updateMovie}
              onProgress={(s, e) => updateProgress(movie.id, s, e)}
              onRefresh={() => refreshFromTmdb(movie.id)}
              expandedNotes={expandedNotes}
              toggleNotes={toggleNotes}
              onSaveNotes={updateNotes}
              loading={loading}
            />
          ))
        )}
      </div>
    </>
  );
}
