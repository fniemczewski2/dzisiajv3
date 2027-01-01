// components/movies/MovieList.tsx

import React, { useState, useMemo } from "react";
import { useToast } from "@/providers/ToastProvider";
import { Clapperboard } from "lucide-react";
import { useSettings } from "@/hooks/db/useSettings";
import { AddButton, RefreshButton } from "../ui/CommonButtons";
import SearchBar from "../ui/SearchBar";
import MovieAddForm from "./MovieForm";
import MovieCard from "./MovieCard";
import { LeaveListButton, SharedListSwitcher } from "../sharing/SharedListControls";
import SharedMovieCard from "./SharedMovieCard";
import { SkeletonList } from "../ui/Skeleton";
import LoadGate from "@/components/ui/LoadGate";
import NoResultsState from "../ui/NoResultsState";
import SelectSwitcher from "../ui/SelectSwitcher";
import FilterChips from "../ui/FilterChips";
import type { MediaType, Movie, NewMovieData, SharedMovie } from "@/types/movies";
import type { SharedPerson } from "@/types/shares";
import { formatPlatforms, hasPlatform, platformOptions } from "@/lib/moviePlatforms";

const EMPTY_LABEL: Partial<Record<string, string>> = { tv: "seriali", movie: "filmów" };
interface MoviesProps {
  movies: Movie[];
  addMovie: (movie: NewMovieData) => Promise<boolean>;
  updateMovie: (movie: Movie) => Promise<boolean>;
  deleteMovie: (id: string) => Promise<void>;
  toggleWatched: (id: string) => Promise<void>;
  updateNotes: (id: string, notes: string) => Promise<void>;
  updateProgress: (id: string, season: number, episode: number) => Promise<void>;
  refreshFromTmdb: (id: string) => Promise<void>;
  /** Odświeżenie dostępności na platformach dla wszystkich zapisanych pozycji. */
  refreshAllFromTmdb: () => Promise<{ updated: number; failed: number }>;
  loading: boolean;
  sharing: MovieSharing;
}

/** Podgląd list innych osób (hooks/db/useSharing.ts); własną udostępnia się w Ustawieniach. */
export interface MovieSharing {
  people: readonly SharedPerson[];
  /** Osoba, której listę oglądamy; null – własna. */
  viewed: SharedPerson | null;
  sharedMovies: readonly SharedMovie[];
  sharedLoading: boolean;
  onView: (ownerId: string) => void;
  onLeave: (person: SharedPerson) => void;
}

/** Ten sam tytuł na własnej liście: po identyfikatorze TMDB, a bez niego po nazwie. */
function isOnList(movies: readonly Movie[], shared: SharedMovie): boolean {
  const title = shared.title.toLocaleLowerCase("pl");
  return movies.some((m) =>
    m.tmdb_id && shared.tmdb_id
      ? m.tmdb_id === shared.tmdb_id && typeOf(m) === typeOf(shared)
      : m.title.toLocaleLowerCase("pl") === title
  );
}

const toNewMovie = (m: SharedMovie): NewMovieData => ({
  title: m.title,
  genre: m.genre,
  rating: m.rating,
  platforms: m.platforms,
  description: m.description,
  media_type: typeOf(m),
  tmdb_id: m.tmdb_id ?? null,
  poster_path: m.poster_path ?? null,
  release_year: m.release_year ?? null,
  seasons_count: m.seasons_count ?? null,
  episodes_count: m.episodes_count ?? null,
  series_status: m.series_status ?? null,
});

type TypeFilter = MediaType | "all";

const typeOf = (m: SharedMovie): MediaType => m.media_type ?? "movie";

function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const last = n % 10;
  const lastTwo = n % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

function sortMovies<T extends SharedMovie>(movies: readonly T[], sortType = "updated_desc"): T[] {
  const byDate = (a: T, b: T) =>
    new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime();
  const sortFn = (a: T, b: T) => {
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
  movies: ownMovies,
  loading,
  sharing,
  addMovie,
  updateMovie,
  deleteMovie,
  toggleWatched,
  updateNotes,
  updateProgress,
  refreshFromTmdb,
  refreshAllFromTmdb,
}: Readonly<MoviesProps>) {
  const { viewed } = sharing;
  const movies: readonly SharedMovie[] = viewed ? sharing.sharedMovies : ownMovies;
  const ownById = useMemo(() => new Map(ownMovies.map((m) => [m.id, m])), [ownMovies]);
  const { settings } = useSettings();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  /** Filtr platformy; pusty napis = bez ograniczenia. */
  const [chosenPlatform, setPlatformFilter] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const tv = movies.filter((m) => typeOf(m) === "tv").length;
    return { all: movies.length, movie: movies.length - tv, tv };
  }, [movies]);

  const sortedMovies = useMemo(() => sortMovies(movies, settings?.sort_movies), [movies, settings?.sort_movies]);

  /** Platformy obecne w kolekcji – opcje filtra. Znikają, gdy ostatnia pozycja z platformy zniknie. */
  const ofType = useMemo(
    () => movies.filter((m) => typeFilter === "all" || typeOf(m) === typeFilter),
    [movies, typeFilter]
  );
  const platforms = useMemo(() => platformOptions(ofType), [ofType]);
  // Platforma, której nie ma już na liście, działa jak „Wszystkie”.
  const platformFilter = platforms.includes(chosenPlatform) ? chosenPlatform : "";

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("pl");
    return sortedMovies.filter((m) => {
      if (typeFilter !== "all" && typeOf(m) !== typeFilter) return false;
      if (platformFilter && !hasPlatform(m.platforms, platformFilter)) return false;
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

  const emptyText = EMPTY_LABEL[typeFilter] ?? "filmów ani seriali";
  const isFiltering = searchQuery.trim().length > 0 || platformFilter !== "";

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
          {viewed ? (
            <LeaveListButton onClick={() => sharing.onLeave(viewed)} />
          ) : (
            <>
              {/* Katalogi platform zmieniają się co miesiąc – stąd ręczne odświeżenie całej listy. */}
              <RefreshButton onClick={() => void handleRefreshAll()} small />
              {!showAddForm && <AddButton onClick={() => setShowAddForm(true)} />}
            </>
          )}
        </div>
      </div>

      {!viewed && showAddForm && (
        <div className="mb-8">
          <MovieAddForm onSubmit={handleAddMovie} onCancel={() => setShowAddForm(false)} loading={loading} />
        </div>
      )}

      <SharedListSwitcher people={sharing.people} viewed={viewed} onView={sharing.onView} />

      <SelectSwitcher
        Icon={Clapperboard}
        title="Rodzaj"
        label="Wybierz rodzaj:"
        value={typeFilter}
        onChange={(value) => setTypeFilter(value as TypeFilter)}
        options={[
          { value: "all", label: `Wszystko (${counts.all})` },
          { value: "movie", label: `Filmy (${counts.movie})` },
          { value: "tv", label: `Seriale (${counts.tv})` },
        ]}
      />

      <FilterChips
        legend="Platforma"
        options={platforms.map((platform) => ({
          value: platform,
          label: platform,
          count: ofType.filter((m) => hasPlatform(m.platforms, platform)).length,
        }))}
        total={ofType.length}
        value={platformFilter}
        onChange={setPlatformFilter}
      />

      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Szukaj w filmach i serialach…"
        suggestions={suggestions}
        resultsCount={isFiltering ? filteredMovies.length : undefined}
        resultsLabel={isFiltering ? resultsLabel : undefined}
        className="mb-8"
      />

      <LoadGate queries={[viewed ? "shared-content" : "movies"]} message="Nie udało się pobrać listy filmów.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {viewed && sharing.sharedLoading && (
            <div className="col-span-full">
              <SkeletonList count={4} variant="movie" />
            </div>
          )}
          {filteredMovies.length === 0 && !(viewed && sharing.sharedLoading) && (
            <div className="col-span-full">
              <NoResultsState text={emptyText} isSearch={isFiltering} />
            </div>
          )}
          {filteredMovies.map((shown) => {
            if (viewed) {
              return (
                <SharedMovieCard
                  key={shown.id}
                  movie={shown}
                  onMyList={isOnList(ownMovies, shown)}
                  onAdd={() => addMovie(toNewMovie(shown))}
                />
              );
            }
            const movie = ownById.get(shown.id);
            return (
              movie && (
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
              )
            );
          })}
        </div>
      </LoadGate>
    </>
  );
}
