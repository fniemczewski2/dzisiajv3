// hooks/db/useMovieShares.ts
//
// Filmy z listy udostępnionej przez inną osobę – bez notatek, postępu i dat obejrzenia.

import { useSharedContent } from "@/hooks/db/useSharing";
import type { SharedMovie } from "@/types/movies";

const NO_MOVIES: SharedMovie[] = [];

export function useSharedMovies(ownerId: string | null) {
  const { rows, loading } = useSharedContent<SharedMovie>("movies", ownerId);
  return { movies: rows ?? NO_MOVIES, loading };
}
