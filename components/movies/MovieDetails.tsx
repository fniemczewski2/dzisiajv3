// components/movies/MovieDetails.tsx
//
// Treść karty filmu lub serialu (plakat, tytuł, znaczniki, opis) – wspólna dla własnej i udostępnionej listy.

import React, { useState } from "react";
import Image from "next/image";
import { CalendarDays, Check, ChevronDown, ChevronUp, Film, Layers, Star, Tv } from "lucide-react";
import { formatAmount } from "@/lib/amountUtils";
import { posterUrl } from "@/lib/tmdb";
import type { MediaType, SharedMovie } from "@/types/movies";
import { MediaTypeBadge, pluralSeasons } from "./MovieForm";

const chip =
  "flex items-center text-xs font-bold text-text-secondary bg-surface border border-line px-2 py-1 rounded-lg";

interface Props {
  movie: SharedMovie;
  /** Znacznik przy obejrzanej pozycji: data albo „Obejrzane”; null – bez znacznika. */
  watchedLabel: string | null;
  /** Między znacznikami a opisem (postęp serialu). */
  children?: React.ReactNode;
}

export default function MovieDetails({ movie, watchedLabel, children }: Readonly<Props>) {
  const [showDescription, setShowDescription] = useState(false);
  const type: MediaType = movie.media_type ?? "movie";
  const isTv = type === "tv";
  const poster = posterUrl(movie.poster_path, "w92");

  return (
    <>
      <div className="mb-3 flex gap-3">
        {poster && (
          <Image
            src={poster}
            alt=""
            width={56}
            height={84}
            loading="lazy"
            className="h-21 w-14 shrink-0 rounded-lg object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="mb-1.5">
            <MediaTypeBadge type={type} />
          </div>
          <h3
            className={`text-lg leading-tight font-bold break-words ${movie.watched ? "text-text-muted line-through" : "text-text"}`}
          >
            {movie.title}
            {movie.release_year && (
              <span className="text-base font-normal text-text-muted"> ({movie.release_year})</span>
            )}
          </h3>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {movie.rating != null && movie.rating > 0 && (
          <span className="flex items-center rounded-lg bg-warning-soft px-2 py-1 text-xs font-bold text-warning">
            <Star className="mr-1 h-3.5 w-3.5 fill-current" />
            {formatAmount(movie.rating, 1)}
          </span>
        )}
        {isTv && movie.seasons_count ? (
          <span className={chip}>
            <Layers className="mr-1 h-3.5 w-3.5 text-primary" />
            {movie.seasons_count} {pluralSeasons(movie.seasons_count)}
            {movie.episodes_count ? ` · ${movie.episodes_count} odc.` : ""}
          </span>
        ) : null}
        {isTv && movie.series_status && (
          <span className={chip}>
            <CalendarDays className="mr-1 h-3.5 w-3.5 text-primary" />
            {movie.series_status}
          </span>
        )}
        {movie.genre && (
          <span className={chip}>
            <Film className="mr-1 h-3.5 w-3.5 text-primary" />
            {movie.genre}
          </span>
        )}
        {movie.watched && watchedLabel && (
          <span className={chip}>
            <Check className="mr-1 h-3.5 w-3.5 text-success" />
            {watchedLabel}
          </span>
        )}
        {(movie.platforms ?? []).map((platform) => (
          <span key={platform} className={chip}>
            <Tv className="mr-1 h-3.5 w-3.5 text-primary" />
            {platform}
          </span>
        ))}
      </div>

      {children}
      {movie.description && (
        <div className="mt-2 mb-2">
          <button
            onClick={() => setShowDescription(!showDescription)}
            type="button"
            aria-expanded={showDescription}
            className="flex items-center gap-1 text-xs font-bold text-primary transition-colors hover:text-primary-strong"
          >
            Opis
            {showDescription ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showDescription && (
            <p className="mt-1.5 rounded-lg border border-line bg-surface p-2.5 text-xs leading-relaxed whitespace-pre-wrap text-text-secondary">
              {movie.description}
            </p>
          )}
        </div>
      )}
    </>
  );
}
