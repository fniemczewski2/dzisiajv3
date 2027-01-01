// components/movies/SharedMovieCard.tsx
//
// Pozycja z cudzej listy: tylko podgląd i „Dodaj do mojej listy”. Kopia ma własny stan obejrzenia.

import React from "react";
import { CopyToMine } from "../sharing/SharedListControls";
import MovieDetails from "./MovieDetails";
import type { SharedMovie } from "@/types/movies";

interface Props {
  movie: SharedMovie;
  /** Ten sam tytuł jest już na liście oglądającego. */
  onMyList: boolean;
  onAdd: () => Promise<unknown>;
}

export default function SharedMovieCard({ movie, onMyList, onAdd }: Readonly<Props>) {
  return (
    <div className={`rounded-xl border p-4 ${movie.watched ? "border-line bg-surface" : "card"}`}>
      <div className="flex h-full flex-col">
        <div className={`flex-1 ${movie.watched ? "opacity-60 grayscale-[0.3]" : ""}`}>
          <MovieDetails movie={movie} watchedLabel="Obejrzane" />
        </div>
        <div className="flex min-h-11 items-center justify-end pt-2">
          <CopyToMine name={movie.title} onMyList={onMyList} onCopy={onAdd} />
        </div>
      </div>
    </div>
  );
}
