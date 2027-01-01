// __tests__/components/MovieSharing.test.tsx
//
// Udostępniona lista filmów: odbiorca ogląda i kopiuje tytuły, ale nie ma żadnej akcji zmieniającej cudzą listę.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MovieWatchlist, { type MovieSharing } from "@/components/movies/MovieList";
import MovieSharePanel from "@/components/movies/MovieSharePanel";
import type { Movie, SharedMovie } from "@/types/movies";

vi.mock("@/hooks/db/useSettings", () => ({
  useSettings: () => ({ settings: { sort_movies: "alphabetical", users: ["anna@x.pl", "jan@x.pl"] } }),
}));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast: {} }) }));
vi.mock("@/components/movies/MovieForm", () => ({
  default: () => null,
  MediaTypeBadge: () => null,
  pluralSeasons: () => "",
}));

const base = { genre: null, rating: null, platforms: null, description: null, watched: false, media_type: "movie" };
const own = [{ ...base, id: "m1", user_id: "u1", title: "Diuna", notes: "", tmdb_id: 1 }] as Movie[];
const shared = [
  { ...base, id: "s1", title: "Dune", tmdb_id: 1, watched: true },
  { ...base, id: "s2", title: "Zimna wojna", tmdb_id: 2, watched: true },
] as SharedMovie[];
const anna = { id: "anna", email: "anna@x.pl" };

const addMovie = vi.fn(async () => true);
const none = vi.fn();

const show = (sharing: Partial<MovieSharing>) =>
  render(
    <MovieWatchlist
      movies={own}
      addMovie={addMovie}
      updateMovie={none}
      deleteMovie={none}
      toggleWatched={none}
      updateNotes={none}
      updateProgress={none}
      refreshFromTmdb={none}
      refreshAllFromTmdb={none}
      loading={false}
      sharing={{
        people: [],
        viewed: null,
        sharedMovies: [],
        sharedLoading: false,
        onView: none,
        onLeave: none,
        ...sharing,
      }}
    />
  );

beforeEach(() => vi.clearAllMocks());

describe("udostępniona lista filmów", () => {
  it("cudza lista nie ma akcji edycji, usuwania ani oznaczania", () => {
    show({ people: [anna], viewed: anna, sharedMovies: shared });
    expect(screen.getByText("Zimna wojna")).toBeTruthy();
    expect(screen.queryByText("Diuna")).toBeNull();
    expect(screen.queryByRole("button", { name: /edytuj|usuń|obejrz|notatki|odśwież/i })).toBeNull();
  });

  it("tytuł spoza własnej listy można skopiować – bez stanu obejrzenia właściciela", () => {
    show({ people: [anna], viewed: anna, sharedMovies: shared });
    expect(screen.getByText("Na Twojej liście")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dodaj do mojej listy: Dune" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do mojej listy: Zimna wojna" }));
    expect(addMovie).toHaveBeenCalledWith(expect.objectContaining({ title: "Zimna wojna", tmdb_id: 2 }));
    expect(addMovie).toHaveBeenCalledWith(expect.not.objectContaining({ watched: expect.anything() }));
  });

  it("widok filmów nie ma przycisku udostępniania całej listy", () => {
    show({});
    expect(screen.queryByRole("button", { name: /udostępnij/i })).toBeNull();
  });

  it("panel udostępniania proponuje tylko osoby bez dostępu", () => {
    const outgoing = [
      {
        id: "o1",
        user_id: "u1",
        shared_with_id: "anna",
        kind: "movies" as const,
        scope: "all" as const,
        target: "",
        created_at: "",
        email: "anna@x.pl",
      },
    ];
    render(<MovieSharePanel outgoing={outgoing} onShare={vi.fn(async () => true)} onRemove={none} />);
    const select = screen.getByLabelText("Udostępnij osobie:");
    expect([...select.querySelectorAll("option")].map((o) => o.value)).toEqual(["", "jan@x.pl"]);
    expect(screen.getByRole("button", { name: "Odbierz dostęp: anna@x.pl" })).toBeTruthy();
  });
});
