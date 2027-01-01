// pages/notes/movies.tsx

import React from "react";
import MovieWatchlist from "@/components/movies/MovieList";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useMovies } from "@/hooks/db/useMovies";
import { useSharedMovies } from "@/hooks/db/useMovieShares";
import { useSharing } from "@/hooks/db/useSharing";
import Seo from "@/components/ui/SEO";

export default function MoviesPage() {
  const {
    movies,
    fetching,
    loading,
    addMovie,
    updateMovie,
    deleteMovie,
    toggleWatched,
    updateNotes,
    updateProgress,
    refreshFromTmdb,
    refreshAllFromTmdb,
  } = useMovies();
  const { people, viewed, view, leave } = useSharing("movies");
  const { movies: sharedMovies, loading: sharedLoading } = useSharedMovies(viewed?.id ?? null);

  return (
    <>
      <Seo
        title="Filmy i seriale"
        description="Wyszukuj tytuły w bazie TMDB, zapisuj filmy i seriale do obejrzenia, oceniaj obejrzane i śledź postęp sezonów."
        canonical="https://www.dzisiaj.fun/notes/movies"
      />
      {fetching && movies.length === 0 ? (
        <SkeletonList count={4} variant="movie" />
      ) : (
        <MovieWatchlist
          movies={movies}
          addMovie={addMovie}
          updateMovie={updateMovie}
          deleteMovie={deleteMovie}
          toggleWatched={toggleWatched}
          updateNotes={updateNotes}
          updateProgress={updateProgress}
          refreshFromTmdb={refreshFromTmdb}
          refreshAllFromTmdb={refreshAllFromTmdb}
          loading={loading}
          sharing={{
            people,
            viewed,
            sharedMovies,
            sharedLoading,
            onView: view,
            onLeave: (person) => void leave(person),
          }}
        />
      )}
    </>
  );
}
